// Qué puede ver y hacer cada rol en el panel. Personas, contenidos y reportes son ficticios.
// Comprueba la interfaz. Lo que de verdad protege los datos es RLS, y eso se prueba en la base.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AccessProvider } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";
import { ReportDetailPage } from "@/components/panel/report-detail-page";
import type { ContentType } from "@/lib/panel/content";
import { canOpen, panelModules, type PanelModule, type Role } from "@/lib/panel/permissions";

vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: ReactNode }) => <a href="/panel">{children}</a>,
}));

let tables: Record<string, unknown[]> = {};
let asked: { method: string; table: string; body: unknown }[] = [];
const tablesAsked = () => asked.map(({ table }) => table);
const changes = () => asked.filter(({ method, table }) => method !== "GET" && !(table in reads));
/** Funciones que solo leen, aunque viajen como POST. */
const reads = { get_team_names: [], find_similar_reports: [], find_duplicate_publications: [] };

beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  asked = [];
  tables = {
    publications: [content],
    citizen_reports: [report],
    citizen_report_contacts: [{ name: "Persona Ficticia", email: null, phone: "900 000 000" }],
    provinces: [
      { id: "h", slug: "huanuco", name: "Huánuco", districts: [{ id: "d1", name: "Huánuco" }] },
    ],
  };
  vi.stubGlobal("fetch", async (input: string, init: RequestInit = {}) => {
    const table = new URL(input).pathname.split("/").at(-1)!;
    const method = init.method ?? "GET";
    asked.push({ method, table, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const rows = tables[table] ?? [];
    const single = new Headers(init.headers).get("accept")?.includes("pgrst.object");
    return Response.json(single ? rows[0] : rows);
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const content = {
  id: "c1",
  slug: "obra-ficticia",
  title: "Obra ficticia",
  summary: "Resumen ficticio suficiente",
  institution: "Municipalidad ficticia",
  work_type: "pistas",
  work_state: null,
  source_url: "https://fuente.ejemplo.test/obra",
  status: "draft",
  verification: "official",
  is_demo: false,
  created_by: "otra-persona",
  approved_by: null,
  published_at: null,
  updated_at: "2026-12-20T15:00:00Z",
};
const report = {
  id: "r1",
  kind: "report",
  status: "pending",
  priority: 2,
  assigned_to: null,
  duplicate_of: null,
  awaiting_info: false,
  content_url: null,
  details: {},
  street_reference: "Jr. Ficticio 123",
  description: "Descripción ficticia",
  latitude: null,
  longitude: null,
  occurred_at: null,
  created_at: "2026-12-20T15:00:00Z",
  updated_at: "2026-12-20T15:00:00Z",
  is_test: true,
  road_closure_id: null,
  public_slug: null,
  published_at: null,
  referred_to: null,
  referred_at: null,
  district: { name: "Huánuco" },
  category: { slug: "transito", short_title: "Tránsito", icon: "" },
  topic: null,
};

function show(role: Role, page: ReactNode, userId = "persona-1") {
  const access = { userId, email: "", displayName: "Persona", suspended: false, roles: [role] };
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AccessProvider value={access}>{page}</AccessProvider>
    </QueryClientProvider>,
  );
}
const editor = (type: ContentType, id = "c1") => (
  <ContentEditorPage type={type} id={id} onCreated={() => {}} />
);
const names = (region: HTMLElement) =>
  within(region)
    .queryAllByRole("button")
    .map((button) => button.textContent);

describe("Módulos", () => {
  // A: administración, M: moderación, E: edición, V: verificación, F: fuentes, N: análisis.
  const codes: Record<string, Role> = {
    A: "admin",
    M: "moderator",
    E: "editor",
    V: "verifier",
    F: "source_operator",
    N: "analyst",
  };
  const editorial = "AEVN";
  const opens: Record<PanelModule, string> = {
    dashboard: "AMEVFN",
    community: "AMEVN",
    reports: "AMEV",
    security: "AMV",
    contacts: "AM",
    messages: "AM",
    photos: "AMV",
    closures: "AM",
    history: "AM",
    publications: editorial,
    events: editorial,
    groups: editorial,
    services: editorial,
    places: editorial,
    tourism: editorial,
    health: editorial,
    procedures: editorial,
    education: editorial,
    traffic: editorial,
    power: editorial,
    works: editorial,
    alerts: editorial,
    commerce: editorial,
    jobs: editorial,
    sources: "AEVFN",
    source_review: "AEVFN",
    audit: "A",
    users: "A",
    settings: "A",
  };

  it.each(Object.entries(codes))("%s abre lo suyo y nada más", (code, role) => {
    const modules = Object.keys(panelModules) as PanelModule[];
    expect(modules.filter((module) => canOpen([role], module))).toEqual(
      modules.filter((module) => opens[module].includes(code)),
    );
  });
});

describe("Editor de contenido", () => {
  const verifies = {
    draft: ["Enviar a revisión", "Archivar"],
    in_review: ["Aprobar", "Pedir cambios", "Rechazar"],
    approved: ["Publicar", "Devolver a borrador", "Archivar"],
    published: ["Marcar en actualización", "Archivar"],
    needs_update: ["Volver a mostrar como actual", "Devolver a borrador", "Archivar"],
  };
  type Status = keyof typeof verifies;
  const nothing = { draft: [], in_review: [], approved: [], published: [], needs_update: [] };
  const steps: Partial<Record<Role, Record<Status, string[]>>> = {
    admin: verifies,
    verifier: verifies,
    editor: { ...nothing, draft: ["Enviar a revisión"], in_review: ["Devolver a borrador"] },
    moderator: nothing,
    analyst: nothing,
  };
  const edits: Partial<Record<Role, Status[]>> = {
    admin: ["draft", "in_review", "published", "needs_update"],
    verifier: ["draft", "in_review", "published", "needs_update"],
    editor: ["draft", "in_review"],
  };
  const cases = (Object.keys(steps) as Role[]).flatMap((role) =>
    (Object.keys(verifies) as Status[]).map((status) => [role, status] as const),
  );

  it.each(cases)("%s ante una obra en «%s»", async (role, status) => {
    tables["publications"] = [{ ...content, status }];
    show(role, editor("works"));
    const circuit = await screen.findByRole("region", { name: "Circuito editorial" });
    expect(names(circuit)).toEqual(steps[role]![status]);

    const canEdit = edits[role]?.includes(status) ?? false;
    const title = await screen.findByRole("textbox", { name: /^Nombre de la obra/ });
    expect(title.matches(":disabled")).toBe(!canEdit);
    expect(screen.queryAllByRole("button", { name: "Guardar cambios" })).toHaveLength(
      canEdit ? 1 : 0,
    );
    expect(
      screen.getByRole("button", { name: /acabo de revisar la fuente/ }).matches(":disabled"),
    ).toBe(!canEdit);
    // Decir que algo es oficial es cosa de quien verifica.
    expect(screen.getByLabelText("Nivel de verificación").matches(":disabled")).toBe(
      !["admin", "verifier"].includes(role),
    );
    expect(changes()).toEqual([]);
  });

  it("quien verifica no aprueba lo que escribió", async () => {
    tables["publications"] = [{ ...content, status: "in_review", created_by: "persona-1" }];
    show("verifier", editor("works"));
    const circuit = await screen.findByRole("region", { name: "Circuito editorial" });
    expect(names(circuit)).toEqual(["Pedir cambios", "Rechazar"]);
    expect(circuit).toHaveTextContent("debe aprobarlo otra persona");
  });

  it.each(["admin", "editor", "verifier", "moderator", "analyst"] as const)(
    "%s ante un borrador nuevo",
    async (role) => {
      show(role, editor("works", "nuevo"));
      if (role === "admin" || role === "editor") {
        expect(await screen.findByRole("button", { name: "Crear borrador" })).toBeEnabled();
      } else {
        expect(screen.getByRole("heading", { name: /no puede crear contenido/ })).toBeVisible();
        expect(asked).toEqual([]);
      }
    },
  );

  it("quien edita guarda el texto, no el estado ni la autoría", async () => {
    tables["categories"] = [{ id: "cat", slug: "comercio", short_title: "Comercio" }];
    tables["publications"] = [{ ...content, category_id: "cat", kind: "editorial", body: "Texto" }];
    show("editor", editor("publications"));
    fireEvent.change(await screen.findByLabelText(/^Título \*/), {
      target: { value: "Título corregido" },
    });
    // Con cambios sin guardar no se puede avanzar.
    expect(screen.getByRole("button", { name: "Enviar a revisión" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(changes()).toHaveLength(1));
    const [change] = changes();
    expect(change).toMatchObject({
      method: "PATCH",
      table: "publications",
      body: { title: "Título corregido" },
    });
    for (const name of ["status", "verification", "created_by", "approved_by", "published_at"])
      expect(change!.body).not.toHaveProperty(name);
  });
});

describe("Ficha de un reporte", () => {
  const all = [
    "Aprobar",
    "Aprobar como cierre de calle",
    "Derivar a una autoridad",
    "Tomar en revisión",
    "Pedir más información",
    "Asignar responsable",
    "Cambiar la prioridad",
    "Marcar como duplicado",
    "Rechazar",
    "Archivar",
  ];
  const onlyReports = ["Aprobar como cierre de calle", "Derivar a una autoridad"];
  const checks = ["Aprobar", "Tomar en revisión", "Pedir más información"];
  const decisions: [Role, kind: string, string[]][] = [
    ["admin", "report", all],
    ["moderator", "report", all],
    ["verifier", "report", checks],
    ["editor", "report", []],
    ["analyst", "report", []],
    ["editor", "idea", all.filter((name) => !onlyReports.includes(name))],
    ["analyst", "idea", []],
  ];

  it.each(decisions)("%s ante un envío de tipo %s", async (role, kind, expected) => {
    tables["citizen_reports"] = [{ ...report, kind }];
    show(role, <ReportDetailPage id="r1" />);
    expect(names(await screen.findByRole("region", { name: "Decisión" }))).toEqual(expected);

    const leads = role === "admin" || role === "moderator";
    expect(screen.queryAllByRole("button", { name: "Ver contacto" })).toHaveLength(leads ? 1 : 0);
    await waitFor(() => expect(tablesAsked()).toContain("report_reviews"));
    expect(tablesAsked().includes("citizen_report_images")).toBe(leads || role === "verifier");
    // El contacto no se pide con la ficha, ni siquiera para quien puede verlo.
    expect(tablesAsked()).not.toContain("citizen_report_contacts");
    expect(document.body).not.toHaveTextContent("Persona Ficticia");
  });

  it("moderación ve el contacto solo al pedirlo, y lo puede ocultar", async () => {
    show("moderator", <ReportDetailPage id="r1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Ver contacto" }));
    expect(await screen.findByText("900 000 000")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ocultar" }));
    await waitFor(() => expect(screen.queryByText("900 000 000")).toBeNull());
  });
});
