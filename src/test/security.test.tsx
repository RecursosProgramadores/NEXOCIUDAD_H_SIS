import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReportPage } from "@/components/nexociudad/report-page";
import { SecurityPage } from "@/components/nexociudad/security-page";
import { CityProvider } from "@/components/nexociudad/shared";
import { fetchCityContent } from "@/lib/city-content";
import { locationNote } from "@/lib/community";
import { availableActions, type ReportCase } from "@/lib/panel/community";
import { canOpen } from "@/lib/panel/permissions";
import {
  emergencyNumbers,
  filterSecurity,
  securityGuides,
  securityLevel,
  type SecurityFilters,
} from "@/lib/security";

import { expectEmptyNotice } from "./heading-order";

const now = "2026-12-22T15:00:00Z";
const publication = (slug: string, more: object = {}) => ({
  slug,
  title: `Título ficticio ${slug}`,
  summary: "Resumen ficticio de prueba",
  kind: "editorial",
  verification: "official",
  source_url: "https://ejemplo.test/fuente",
  source: { name: "Fuente ficticia", url: null },
  updated_at: now,
  published_at: now,
  expires_at: null,
  district: null,
  category: { slug: "seguridad" },
  tags: [],
  ...more,
});
const contact = (slug: string, district: string) => ({
  slug,
  name: `Contacto ficticio ${slug}`,
  summary: "Contacto ficticio de prueba",
  verification: "official",
  source_url: "https://ejemplo.test/directorio",
  source: null,
  updated_at: now,
  published_at: now,
  requirements: [],
  schedule: null,
  cost: null,
  phone: "(062) 000-000",
  email: null,
  website_url: null,
  coverage: `Distrito de ${district}`,
  verified_on: "2026-12-22",
  place: null,
  district: { name: district },
  category: { slug: "seguridad" },
});
const report = {
  public_slug: "zona",
  public_title: "Orientación ficticia",
  public_summary: "Resumen ficticio del equipo",
  public_place: "Zona ficticia",
  public_response: null,
  public_event_at: null,
  public_latitude: null,
  public_longitude: null,
  kind: "report",
  status: "published",
  published_at: now,
  resolved_at: null,
  public_updated_at: now,
  district: { name: "Huánuco" },
  category: { slug: "seguridad" },
  topic: { slug: "estafas", label: "Estafas" },
};
const topics = [
  { slug: "basura", kind: "report", label: "Basura" },
  { slug: "seguridad", kind: "report", label: "Seguridad vecinal" },
  { slug: "violencia", kind: "report", label: "Violencia familiar" },
];

let tables: Record<string, unknown[]>;
let fails = false;
beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  fails = false;
  tables = {
    publications: [
      publication("comunicado", { tags: ["estafas"] }),
      publication("alerta", { tags: ["alerta", "desastres"] }),
      publication("sin-respaldo", { tags: ["alerta"], verification: "verified" }),
      publication("guia", { kind: "guide", tags: ["vecinal"] }),
      publication("campana", { tags: ["campanas"] }),
      publication("ajena", { category: { slug: "obras" } }),
    ],
    services: [contact("uno", "Huánuco"), contact("dos", "Amarilis")],
    citizen_reports: [report],
    report_topics: topics,
  };
  vi.stubGlobal("fetch", async (input: string) => {
    if (fails) return Response.json({}, { status: 500 });
    return Response.json(tables[new URL(input).pathname.split("/").at(-1) ?? ""] ?? []);
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function show(component: () => React.JSX.Element) {
  const router = createRouter({
    routeTree: createRootRoute({ component }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <CityProvider>
        <RouterProvider router={router as never} />
      </CityProvider>
    </QueryClientProvider>,
  );
}
function Security() {
  const [filters, setFilters] = useState<SecurityFilters>({});
  return <SecurityPage filters={filters} onChange={setFilters} />;
}

describe("Números de emergencia", () => {
  it("cada número se puede llamar y lleva fuente oficial", async () => {
    show(Security);
    for (const { number, name, sourceUrl } of emergencyNumbers) {
      const link = await screen.findByRole("link", {
        name: new RegExp(`^Llamar al ${number}, ${name}`),
      });
      expect(link).toHaveAttribute("href", `tel:${number}`);
      expect(new URL(sourceUrl).hostname).toBe("www.gob.pe");
    }
    expect(screen.getByText(/no recibe emergencias ni reemplaza/)).toBeInTheDocument();
  });

  it("siguen a la vista si la base falla", async () => {
    fails = true;
    show(Security);
    expect(await screen.findByText(/No pudimos cargar/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Llamar al 105/ })).toBeInTheDocument();
    expect(screen.getByText("Si te roban el celular")).toBeInTheDocument();
    expect(screen.queryByText(/No hay alertas/)).toBeNull();
  });
});

describe("Lo publicado en Seguridad", () => {
  it("distingue consejo, comunicado, alerta y reporte; sin respaldo oficial no es alerta", async () => {
    const levels = Object.fromEntries(
      (await fetchCityContent()).map((item) => [item.ref, securityLevel(item)]),
    );
    expect(levels).toMatchObject({
      comunicado: "statement",
      alerta: "alert",
      "sin-respaldo": "news",
      guia: "advice",
      zona: "citizen",
    });
  });

  it("filtra por distrito y por tema, y deja fuera otras categorías", async () => {
    const items = await fetchCityContent();
    const amarilis = filterSecurity(items, { district: "Amarilis", query: "" });
    expect(amarilis.contacts.map(({ ref }) => ref)).toEqual(["dos"]);
    expect(amarilis.reports).toEqual([]);
    expect(amarilis.notices.map(({ ref }) => ref)).toEqual([
      "alerta",
      "comunicado",
      "sin-respaldo",
    ]);
    const scams = filterSecurity(items, { theme: "estafas", query: "" });
    expect(scams.notices.map(({ ref }) => ref)).toEqual(["comunicado"]);
    expect(scams.reports.map(({ ref }) => ref)).toEqual(["zona"]);
  });

  it("muestra el contacto local con llamada, fuente y fecha, y rotula el reporte", async () => {
    show(Security);
    const card = within(
      (await screen.findByRole("link", { name: "Contacto ficticio uno" })).closest(
        "article",
      ) as HTMLElement,
    );
    expect(card.getByRole("link", { name: /^Llamar a/ })).toHaveAttribute("href", "tel:062000000");
    expect(card.getByText(/Comprobado el/)).toBeInTheDocument();
    expect(card.getByText("La fuente no indica el horario")).toBeInTheDocument();
    expect(
      screen.getByText("Reporte ciudadano no verificado por una autoridad"),
    ).toBeInTheDocument();
  });

  it("busca, avisa si no hay nada y quita los filtros", async () => {
    show(Security);
    await screen.findByText("Título ficticio alerta");
    fireEvent.change(screen.getByLabelText("Buscar en seguridad"), { target: { value: "zzzz" } });
    expect(screen.getByText("No encontramos nada con estos filtros")).toBeInTheDocument();
    expectEmptyNotice("No encontramos nada con estos filtros", 2);
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
    fireEvent.click(screen.getByRole("button", { name: "Desapariciones" }));
    expect(screen.getByRole("button", { name: "Desapariciones" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("status")).toHaveTextContent("1 resultado");
  });

  it("sin nada publicado, lo dice y mantiene la prevención", async () => {
    tables = {};
    show(Security);
    expect(await screen.findByText(/No hay alertas ni comunicados/)).toBeInTheDocument();
    expect(screen.getByText(/verificando los teléfonos locales/)).toBeInTheDocument();
    expect(document.querySelectorAll(".nc-security-guide")).toHaveLength(securityGuides.length);
  });

  it("un reporte de seguridad no promete un punto en el mapa", async () => {
    const item = (await fetchCityContent()).find(({ ref }) => ref === "zona");
    expect(item && locationNote(item)).toBe("Zona general, sin punto exacto");
    expect(item?.point).toBeNull();
  });
});

describe("Reporte privado", () => {
  it("con un tema de seguridad avisa a quién llamar y qué no escribir", async () => {
    tables["categories"] = [];
    show(() => <ReportPage tipo="reporte" tema="violencia" contenido={undefined} />);
    const select = await screen.findByLabelText(/Categoría/);
    await vi.waitFor(() => expect(select).toHaveValue("violencia"));
    expect(screen.getByText(/No escribas nombres, placas/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "100" })).toHaveAttribute("href", "tel:100");
    fireEvent.change(select, { target: { value: "basura" } });
    expect(screen.queryByText(/No escribas nombres, placas/)).toBeNull();
  });
});

describe("Panel de Seguridad", () => {
  const base: ReportCase = {
    kind: "report",
    status: "in_review",
    road_closure_id: null,
    published_at: null,
  };
  it("solo entran administración, moderación y verificación", () => {
    expect(canOpen(["moderator"], "security")).toBe(true);
    expect(canOpen(["verifier"], "security")).toBe(true);
    expect(canOpen(["editor"], "security")).toBe(false);
    expect(canOpen(["analyst"], "security")).toBe(false);
  });
  it("deriva moderación; lo derivado se resuelve, se publica como orientación o se archiva", () => {
    expect(availableActions(["moderator"], base)).toContain("refer");
    expect(availableActions(["verifier"], base)).not.toContain("refer");
    expect(availableActions(["moderator"], { ...base, kind: "idea" })).not.toContain("refer");
    expect(availableActions(["moderator"], { ...base, status: "referred" })).toEqual([
      "publish",
      "resolve",
      "assign",
      "set_priority",
      "expire",
    ]);
  });
});
