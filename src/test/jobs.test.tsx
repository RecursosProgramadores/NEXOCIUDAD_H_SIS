import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { JobDetailPage } from "@/components/nexociudad/job-detail-page";
import { JobsPage } from "@/components/nexociudad/jobs-page";
import { AccessProvider } from "@/components/panel/access";
import { JobEditorPage } from "@/components/panel/job-editor-page";
import {
  closingPhrase,
  fetchJob,
  fetchJobs,
  filterJobs,
  jobSearchSchema,
  jobValidity,
  type Job,
} from "@/lib/jobs";
import { toPanelError } from "@/lib/panel/errors";
import { jobActions, jobChecks, jobFiltersSchema, readJobForm } from "@/lib/panel/jobs";
import { canOpen, type Role } from "@/lib/panel/permissions";

import { expectEmptyNotice } from "./heading-order";

type Reply = { data: unknown; error: unknown };
const backend = {
  tables: {} as Record<string, unknown>,
  rpc: vi.fn<(name: string, args: Record<string, unknown>) => Reply>(),
};
vi.mock("@/lib/supabase", () => ({
  getSupabase: () => ({
    rpc: async (name: string, args: Record<string, unknown>) =>
      name === "get_team_names"
        ? { data: [{ id: "u1", display_name: "Persona Uno" }], error: null }
        : backend.rpc(name, args),
    from: (table: string) => {
      const query: Record<string, unknown> = {};
      for (const method of ["select", "eq", "is", "order", "limit", "single"]) {
        query[method] = () => query;
      }
      query["then"] = (resolve: (value: Reply) => unknown) =>
        Promise.resolve({ data: backend.tables[table] ?? [], error: null }).then(resolve);
      return query;
    },
  }),
}));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: ReactNode }) => <a href="/interno">{children}</a>,
}));

const hour = 3_600_000;
const inHours = (hours: number) => new Date(Date.now() + hours * hour).toISOString();
const config = { url: "https://base.example.test", publishableKey: "publica" };

const job: Job = {
  slug: "tecnico-ficticio",
  external_id: "CAS 001",
  title: "Técnico ficticio en archivo",
  employer: "Entidad ficticia",
  kind: "cas",
  sector: "public",
  summary: "Resumen ficticio de la convocatoria.",
  requirements: ["Requisito ficticio"],
  education: null,
  experience: null,
  modality: "onsite",
  salary: "S/ 1 800",
  contract_type: null,
  vacancies: 2,
  posted_on: "2026-12-01",
  closes_on: "2099-01-10",
  closes_time: null,
  closes_at: "2099-01-11T04:59:59+00:00",
  source_url: "https://entidad.example.test/convocatoria",
  application_url: "https://entidad.example.test/postular?id=7",
  verified_on: "2026-12-20",
  featured_position: null,
  expired_at: null,
  published_at: "2026-12-20T15:00:00Z",
  district: { slug: "huanuco", name: "Huánuco", province: { name: "Huánuco" } },
  source: { name: "Fuente ficticia" },
};
const privateJob: Job = {
  ...job,
  slug: "venta-ficticia",
  title: "Ventas ficticias",
  employer: "Empresa ficticia",
  kind: "internship",
  sector: "private",
  modality: "remote",
  salary: null,
  closes_on: null,
  closes_at: null,
  district: { slug: "amarilis", name: "Amarilis", province: { name: "Huánuco" } },
};
const expired: Job = {
  ...job,
  slug: "vencida-ficticia",
  title: "Vencida ficticia",
  closes_at: inHours(-1),
};

function show(node: ReactNode, client = new QueryClient()) {
  client.setDefaultOptions({ queries: { retry: false } });
  render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  backend.rpc.mockReset();
  backend.tables = {};
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Vigencia", () => {
  it("distingue vigente, vence pronto, vencida y sin fecha", () => {
    const at = (closes_at: string | null, expired_at: string | null = null) =>
      jobValidity({ closes_at, expired_at });
    expect(at(inHours(100))).toBe("active");
    expect(at(inHours(71))).toBe("closing_soon");
    expect(at(inHours(-1))).toBe("expired");
    expect(at(null)).toBe("unknown");
    expect(at(inHours(100), inHours(-1))).toBe("expired");
  });

  it("cuenta los días en hora de Perú", () => {
    const now = Date.parse("2026-12-21T15:00:00-05:00");
    expect(closingPhrase("2026-12-21T23:59:59-05:00", now)).toBe("Cierra hoy");
    expect(closingPhrase("2026-12-22T17:00:00-05:00", now)).toBe("Cierra mañana");
    expect(closingPhrase("2026-12-26T23:59:59-05:00", now)).toBe("Cierra en 5 días");
    expect(closingPhrase("2026-12-20T23:59:59-05:00", now)).toBe("Cerrada");
  });
});

describe("Filtros públicos", () => {
  const all = [job, privateJob, expired];
  const titles = (filters: object, query = "") =>
    filterJobs(all, jobSearchSchema.parse(filters), query).map(({ slug }) => slug);

  it("una vencida nunca aparece", () => {
    expect(titles({})).toEqual(["tecnico-ficticio", "venta-ficticia"]);
  });
  it("filtra por distrito, sector, modalidad y pestaña", () => {
    expect(titles({ distrito: "amarilis" })).toEqual(["venta-ficticia"]);
    expect(titles({ sector: "public" })).toEqual(["tecnico-ficticio"]);
    expect(titles({ modalidad: "remote" })).toEqual(["venta-ficticia"]);
    expect(titles({ tipo: "estado" })).toEqual(["tecnico-ficticio"]);
    expect(titles({ tipo: "practicas" })).toEqual(["venta-ficticia"]);
    expect(titles({ tipo: "ferias" })).toEqual([]);
  });
  it("busca por puesto o institución sin mirar tildes", () => {
    expect(titles({}, "TECNICO")).toEqual(["tecnico-ficticio"]);
    expect(titles({}, "empresa")).toEqual(["venta-ficticia"]);
  });
  it("descarta filtros inventados en la dirección", () => {
    expect(jobSearchSchema.parse({ sector: "otro", distrito: "a b", tipo: 3 })).toEqual({});
  });
});

describe("Consulta pública", () => {
  it("pide solo lo publicado y ningún dato interno", async () => {
    fetchMock.mockResolvedValue(Response.json([job]));
    expect(await fetchJobs(config)).toHaveLength(1);
    const url = String(fetchMock.mock.calls[0]?.[0]);
    expect(url).toContain("status=eq.published");
    expect(url).not.toMatch(/created_by|reviewed_by|approved_by|capture_id|is_demo/);
  });
  it("una dirección rara no llega a la base", async () => {
    expect(await fetchJob("x&status=eq.draft", config)).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("Página de empleos", () => {
  const page = (items: Job[], filters = {}, onChange = vi.fn()) => {
    fetchMock.mockResolvedValue(Response.json([]));
    show(
      <JobsPage
        initial={{ items, loadedAt: Date.now() }}
        initialContent={{ items: [], loadedAt: Date.now() }}
        filters={filters}
        onChange={onChange}
      />,
    );
    return onChange;
  };

  it("muestra cierre, fuente y lleva a la fuente original para postular", () => {
    page([job]);
    const card = screen.getByRole("article");
    expect(within(card).getByText("Fuente: Fuente ficticia")).toBeTruthy();
    expect(within(card).getByText(/^Cierra en/)).toBeTruthy();
    const link = within(card).getByRole("link", { name: /^Postular en fuente oficial/ });
    expect(link.getAttribute("href")).toBe(job.application_url);
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });
  it("no inventa el sueldo ni la fecha de cierre", () => {
    page([privateJob]);
    expect(screen.getAllByText("No indicado por la fuente")).toHaveLength(2);
  });
  it("avisa cuando vence pronto", () => {
    page([{ ...job, closes_at: inHours(20) }]);
    expect(screen.getByText("Vence pronto")).toBeTruthy();
  });
  it("las pestañas y los desplegables cambian la dirección", () => {
    const onChange = page([job, privateJob]);
    fireEvent.click(screen.getByRole("button", { name: "Privadas" }));
    expect(onChange).toHaveBeenLastCalledWith({ tipo: "privadas" });
    fireEvent.change(screen.getByLabelText("Distrito"), { target: { value: "amarilis" } });
    expect(onChange).toHaveBeenLastCalledWith({ distrito: "amarilis" });
  });
  it("una búsqueda sin coincidencias lo dice y conserva el orden de encabezados", () => {
    page([job]);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzzz" } });
    expectEmptyNotice("No hay oportunidades con estos filtros", 2);
  });
  it("sin convocatorias vigentes lo dice, sin rellenar", () => {
    page([expired]);
    expect(screen.getByText("Todavía no hay oportunidades vigentes")).toBeTruthy();
    expect(screen.queryByText("Vencida ficticia")).toBeNull();
  });
  it("un fallo de conexión no parece una lista vacía", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    vi.stubEnv("VITE_SUPABASE_URL", config.url);
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", config.publishableKey);
    show(<JobsPage filters={{}} onChange={vi.fn()} />);
    expect(await screen.findByText(/No pudimos cargar la información/)).toBeTruthy();
    expect(screen.queryByText("Todavía no hay oportunidades vigentes")).toBeNull();
  });
});

describe("Ficha pública", () => {
  it("vencida, no deja postular", () => {
    show(<JobDetailPage job={expired} />);
    expect(screen.getByText("Esta convocatoria ya venció.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Postular/ })).toBeNull();
  });
  it("envía un aviso sin datos de contacto", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", config.url);
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", config.publishableKey);
    fetchMock.mockResolvedValue(Response.json(true));
    show(<JobDetailPage job={job} />);
    fireEvent.click(screen.getByRole("button", { name: /^Reportar una convocatoria/ }));
    fireEvent.change(screen.getByLabelText(/^¿Qué ocurre/), { target: { value: "broken_link" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar aviso" }));
    expect(await screen.findByText(/^Gracias/)).toBeTruthy();
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as object;
    expect(Object.keys(body).sort()).toEqual(["p_client_token", "p_detail", "p_reason", "p_slug"]);
  });
});

describe("Permisos y pasos del panel", () => {
  const open = { closes_at: null, expired_at: null };
  it("cada rol ve solo sus pasos", () => {
    const steps = (role: Role, status: "draft" | "in_review" | "approved" | "published") =>
      jobActions([role], { ...open, status }, false);
    expect(steps("editor", "draft")).toEqual(["submit"]);
    expect(steps("editor", "in_review")).toEqual(["return"]);
    expect(steps("verifier", "in_review")).toEqual(["approve", "return", "reject"]);
    expect(steps("verifier", "approved")).toEqual(["publish", "return", "expire", "archive"]);
    expect(steps("admin", "published")).toEqual(["expire", "archive"]);
    expect(steps("analyst", "draft")).toEqual([]);
  });
  it("nadie aprueba ni publica una vencida, y verificación no aprueba lo propio", () => {
    const old = { closes_at: inHours(-1), expired_at: null };
    expect(jobActions(["admin"], { ...old, status: "in_review" }, false)).not.toContain("approve");
    expect(jobActions(["admin"], { ...old, status: "approved" }, false)).not.toContain("publish");
    expect(jobActions(["verifier"], { ...open, status: "in_review" }, true)).not.toContain(
      "approve",
    );
  });
  it("moderación y operación de fuentes no entran al módulo", () => {
    expect((["admin", "editor", "verifier", "analyst"] as const).every(canOpenJobs)).toBe(true);
    expect((["moderator", "source_operator"] as const).some(canOpenJobs)).toBe(false);
  });
  const canOpenJobs = (role: Role) => canOpen([role], "jobs");

  it("lo que la fuente no dice se guarda vacío", () => {
    const form = new FormData();
    form.set("title", " Puesto ficticio ");
    form.set("requirements", "Uno\n\n Dos ");
    form.set("salary", " ");
    form.set("vacancies", "");
    expect(readJobForm(form)).toMatchObject({
      title: "Puesto ficticio",
      requirements: ["Uno", "Dos"],
      salary: null,
      vacancies: null,
      closes_on: null,
      district_id: null,
      is_demo: false,
    });
  });
  it("los filtros raros vuelven a lo normal y los errores se entienden", () => {
    expect(jobFiltersSchema.parse({ estado: "x", sector: "y", pagina: 0 })).toEqual({
      estado: "todos",
      pagina: 1,
    });
    const message = 'violates check constraint "job_opportunities_dates"';
    expect(toPanelError({ code: "23514", message }).message).toMatch(/fecha de cierre/);
  });
});

describe("Editor del panel", () => {
  const source = { id: "s1", name: "Fuente ficticia", status: "enabled" };
  const row = {
    ...job,
    id: "j1",
    source_id: "s1",
    district_id: null,
    status: "in_review",
    is_demo: false,
    created_by: "u1",
    created_at: "2026-12-20T15:00:00Z",
    updated_at: "2026-12-20T15:00:00.123456+00:00",
    reviewed_by: null,
    reviewed_at: null,
    source,
    capture: { requested_url: job.source_url, original_text: "Original ficticio", evidence: {} },
  };
  const editor = (id: string, roles: Role[], userId = "u2", copyFrom?: string) => {
    const onCreated = vi.fn();
    show(
      <AccessProvider
        value={{ userId, email: "", displayName: "Persona", suspended: false, roles }}
      >
        <JobEditorPage id={id} copyFrom={copyFrom} onCreated={onCreated} />
      </AccessProvider>,
    );
    return onCreated;
  };
  beforeEach(() => {
    backend.tables = { sources: [source], provinces: [], job_opportunities: row };
  });
  const fill = async () => {
    fireEvent.change(await screen.findByLabelText(/^Fuente/), { target: { value: "s1" } });
    for (const [label, value] of [
      [/^Enlace de la convocatoria/, job.source_url],
      [/^Enlace para postular/, job.application_url],
      [/^Título o puesto/, job.title],
      [/^Institución o empresa/, job.employer],
      [/^Tipo \*/, "cas"],
      [/^Sector/, "public"],
      [/^Descripción breve/, job.summary],
      [/^Texto original/, "Original ficticio"],
    ] as const) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }
    fireEvent.click(screen.getByRole("button", { name: "Crear borrador" }));
  };

  it("crea un borrador con el original aparte", async () => {
    backend.rpc.mockReturnValue({ data: { id: "j9", duplicate: false }, error: null });
    const onCreated = editor("nuevo", ["editor"]);
    await fill();
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith("j9"));
    expect(backend.rpc.mock.calls[0]).toMatchObject([
      "register_job",
      { p_original_text: "Original ficticio", p_values: { salary: null, closes_on: null } },
    ]);
  });
  it("si ya existe una igual, lo dice y conserva lo escrito", async () => {
    backend.rpc.mockReturnValue({ data: { id: "j1", duplicate: true }, error: null });
    const onCreated = editor("nuevo", ["editor"]);
    await fill();
    expect(await screen.findByText(/Ya hay una oportunidad igual/)).toBeTruthy();
    expect(onCreated).not.toHaveBeenCalled();
    expect((screen.getByLabelText(/^Título o puesto/) as HTMLInputElement).value).toBe(job.title);
  });
  it("sin fuentes habilitadas no se puede registrar", async () => {
    backend.tables["sources"] = [{ ...source, status: "proposed" }];
    editor("nuevo", ["admin"]);
    expect(await screen.findByText("No hay fuentes habilitadas")).toBeTruthy();
  });
  it("quien solo analiza no registra", async () => {
    editor("nuevo", ["analyst"]);
    expect(await screen.findByText("Tu rol no puede registrar oportunidades")).toBeTruthy();
  });
  it("al duplicar no arrastra código, fechas ni verificación", async () => {
    editor("nuevo", ["editor"], "u2", "j1");
    expect(((await screen.findByLabelText(/^Título o puesto/)) as HTMLInputElement).value).toBe(
      job.title,
    );
    for (const label of [/^Código/, /^Último día/, /^Día en que comprobaste/]) {
      expect((screen.getByLabelText(label) as HTMLInputElement).value).toBe("");
    }
  });
  it("aprobar exige las ocho comprobaciones y explicar si es propia", async () => {
    backend.rpc.mockReturnValue({ data: "approved", error: null });
    editor("j1", ["admin"], "u1");
    fireEvent.click(await screen.findByRole("button", { name: "Aprobar" }));
    const dialog = await screen.findByRole("alertdialog");
    const boxes = within(dialog).getAllByRole("checkbox") as HTMLInputElement[];
    expect(boxes).toHaveLength(8);
    expect(boxes.every((box) => box.required && !box.checked)).toBe(true);
    boxes.forEach((box) => fireEvent.click(box));
    fireEvent.change(within(dialog).getByLabelText(/^Por qué apruebas/), {
      target: { value: "La comprobé en la fuente" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Aprobar" }));
    await waitFor(() => expect(backend.rpc).toHaveBeenCalled());
    expect(backend.rpc.mock.calls[0]).toEqual([
      "change_job_status",
      {
        p_id: "j1",
        p_updated_at: row.updated_at,
        p_action: "approve",
        p_note: "La comprobé en la fuente",
        p_checks: Object.keys(jobChecks),
      },
    ]);
  });
  it("con la fuente deshabilitada no deja aprobar", async () => {
    backend.tables["job_opportunities"] = { ...row, source: { ...source, status: "paused" } };
    editor("j1", ["admin"]);
    const button = await screen.findByRole("button", { name: "Aprobar" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });
});
