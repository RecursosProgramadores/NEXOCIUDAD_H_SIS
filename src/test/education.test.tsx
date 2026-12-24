// NC-EDUCACION-001. Oportunidades e instituciones ficticias: solo existen en esta prueba.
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

import { DetailPage } from "@/components/nexociudad/detail-page";
import { EducationPage } from "@/components/nexociudad/education-page";
import { CityProvider } from "@/components/nexociudad/shared";
import { fetchCityContent } from "@/lib/city-content";
import {
  educationSearchSchema,
  educationStatus,
  matchesOpportunity,
  splitEducation,
  type EducationFilters,
} from "@/lib/education";
import { isCurrent, mapKind } from "@/lib/map-items";
import { withDetails } from "@/lib/panel/content";
import { toPanelError } from "@/lib/panel/errors";
import { canOpen } from "@/lib/panel/permissions";

import { expectEmptyNotice } from "./heading-order";

const from = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const common = {
  verification: "unverified",
  source_url: "https://www.gob.pe/ficticio",
  source: null,
  updated_at: from(-1),
  published_at: from(-3),
  verified_on: "2026-12-22",
};
const chance = (slug: string, more: object = {}) => ({
  ...common,
  slug,
  name: `Oportunidad ${slug}`,
  summary: "Resumen ficticio de prueba",
  requirements: ["Requisito ficticio"],
  schedule: "Examen ficticio",
  cost: null,
  phone: null,
  email: null,
  website_url: null,
  place: null,
  district: null,
  coverage: "Nacional",
  category: { slug: "educacion" },
  audience: "Público ficticio",
  modality: "online",
  operator: "Entidad Ficticia",
  education_type: "beca",
  education_level: "todos",
  opens_at: null,
  closes_at: from(60),
  venue: null,
  ...more,
});
const school = (slug: string, more: object = {}) => ({
  ...common,
  slug,
  name: `Institución ${slug}`,
  summary: "Resumen ficticio",
  description: "",
  place_type: "education",
  education_kind: "universidad",
  address: "Jirón Ficticio 1",
  official_url: "https://www.gob.pe/ficticio",
  latitude: null,
  longitude: null,
  location_verified_on: null,
  district: { name: "Huánuco", slug: "huanuco", province: null },
  ...more,
});

let tables: Record<string, unknown[]>;
let fails = false;
beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  Element.prototype.scrollIntoView = vi.fn();
  fails = false;
  tables = {
    services: [
      chance("abierta"),
      chance("pronto", { closes_at: from(3), website_url: "https://www.gob.pe/inscripcion" }),
      chance("proxima", { opens_at: from(5) }),
      chance("sin-fecha", { closes_at: null }),
      chance("vencida", { closes_at: from(-2) }),
      chance("curso", {
        education_type: "curso",
        education_level: "tecnico",
        modality: "presencial",
        operator: "Instituto Ficticio",
        district: { name: "Amarilis" },
        cost: "Gratuito",
      }),
    ],
    places: [
      school("con-punto", {
        latitude: -9.93,
        longitude: -76.24,
        location_verified_on: "2026-12-22",
      }),
      school("sin-punto"),
    ],
  };
  vi.stubGlobal("fetch", async (input: string) => {
    const name = new URL(input).pathname.split("/").at(-1) ?? "";
    return fails ? Response.json({}, { status: 500 }) : Response.json(tables[name] ?? []);
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function show(component: () => React.ReactNode) {
  const router = createRouter({
    routeTree: createRootRoute({ component }),
    history: createMemoryHistory(),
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
function Page({ start = {} }: { start?: EducationFilters }) {
  const [filters, setFilters] = useState<EducationFilters>(start);
  return <EducationPage filters={filters} onChange={setFilters} />;
}
const card = async (slug: string) =>
  (await screen.findByRole("heading", { name: `Oportunidad ${slug}` })).closest("article")!;
const load = async () => splitEducation(await fetchCityContent());

describe("página de educación", () => {
  it("calcula el estado con las fechas y lo dice con palabras", async () => {
    show(() => <Page />);
    expect(within(await card("abierta")).getByText("Vigente")).toBeTruthy();
    expect(within(await card("proxima")).getByText("Próxima")).toBeTruthy();
    expect(within(await card("sin-fecha")).getByText("Por confirmar")).toBeTruthy();
    const closed = await card("vencida");
    expect(within(closed).getByText("Cerrada")).toBeTruthy();
    expect(closed.closest("details")!.textContent).toContain("Cerradas recientemente (1)");
  });

  it("reparte cada oportunidad en una sola sección", async () => {
    show(() => <Page />);
    const section = async (slug: string) =>
      within((await card(slug)).closest("section")!).getByRole("heading", { level: 2 }).textContent;
    expect(await section("pronto")).toBe("Convocatorias que cierran pronto");
    expect(await section("abierta")).toBe("Becas y oportunidades");
    expect(await section("curso")).toBe("Cursos y capacitaciones");
    expect(screen.getAllByRole("heading", { name: "Oportunidad pronto" })).toHaveLength(1);
  });

  it("el botón principal sale a la web oficial y muestra fuente y verificación", async () => {
    show(() => <Page />);
    const official = (box: HTMLElement) =>
      within(box).getByRole("link", { name: /Ir a la fuente oficial/ });
    expect(official(await card("pronto")).getAttribute("href")).toBe(
      "https://www.gob.pe/inscripcion",
    );
    expect(official(await card("abierta")).getAttribute("href")).toBe(
      "https://www.gob.pe/ficticio",
    );
    expect((await card("abierta")).textContent).toMatch(/Fuente: .*Verificado el/);
    expect((await card("abierta")).textContent).not.toMatch(/Sin verificar/);
    // El costo solo sale si está confirmado.
    expect((await card("abierta")).textContent).not.toMatch(/Costo/);
    expect(within(await card("curso")).getByText("Gratuito")).toBeTruthy();
    expect(screen.getByText(/Verifica los requisitos directamente/)).toBeTruthy();
    expect(document.querySelector("form, input[type=file], input[type=password]")).toBeNull();
  });

  it("combina filtros y ofrece quitarlos", async () => {
    show(() => <Page />);
    await card("curso");
    const titles = () =>
      screen
        .queryAllByRole("heading", { level: 3 })
        .map(({ textContent }) => textContent)
        .filter((title) => title?.startsWith("Oportunidad"));
    fireEvent.change(screen.getByLabelText("Modalidad"), { target: { value: "presencial" } });
    fireEvent.change(screen.getByLabelText("Nivel educativo"), { target: { value: "tecnico" } });
    fireEvent.change(screen.getByLabelText("Institución"), {
      target: { value: "instituto-ficticio" },
    });
    expect(titles()).toEqual(["Oportunidad curso"]);
    expect(screen.getByText("1 resultado")).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    expect(screen.getByText("No encontramos nada con estos filtros")).toBeTruthy();
    expectEmptyNotice("No encontramos nada con estos filtros", 2);
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
    fireEvent.change(screen.getByLabelText("Estado"), { target: { value: "proxima" } });
    expect(titles()).toEqual(["Oportunidad proxima"]);
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
    fireEvent.change(screen.getByLabelText("Fecha de cierre"), { target: { value: "semana" } });
    expect(titles()).toEqual(["Oportunidad pronto"]);
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
    const chip = screen.getByRole("button", { name: "Curso o capacitación" });
    fireEvent.click(chip);
    expect(chip.getAttribute("aria-pressed")).toBe("true");
    expect(titles()).toEqual(["Oportunidad curso"]);
  });

  it("solo sitúa instituciones con punto comprobado; Escape devuelve el foco", async () => {
    show(() => <Page />);
    const without = (await screen.findByRole("heading", { name: "Institución sin-punto" })).closest(
      "article",
    )!;
    expect(within(without).getByText("Ubicación no disponible")).toBeTruthy();
    expect(within(without).queryByRole("link", { name: /Cómo llegar/ })).toBeNull();
    const pin = await screen.findByRole(
      "button",
      { name: "Institución educativa: Institución con-punto" },
      { timeout: 12_000 },
    );
    fireEvent.click(pin);
    const popup = screen.getByRole("dialog", { name: "Institución con-punto" });
    expect(popup.textContent).toContain("Jirón Ficticio 1");
    expect(within(popup).getByRole("link", { name: /Cómo llegar/ })).toBeTruthy();
    fireEvent.keyDown(popup, { key: "Escape" });
    expect(document.activeElement).toBe(pin);
  });

  it("vacía sigue siendo útil, y avisa si no hay conexión", async () => {
    tables = {};
    show(() => <Page />);
    expect(await screen.findByText("Todavía no hay oportunidades publicadas")).toBeTruthy();
    expect(screen.getByRole("link", { name: /PRONABEC/ }).getAttribute("href")).toBe(
      "https://www.gob.pe/pronabec",
    );
    cleanup();
    fails = true;
    show(() => <Page />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByText("Todavía no hay oportunidades publicadas")).toBeNull();
  });
});

describe("ficha y reglas", () => {
  it("la ficha reúne todo y no inventa fechas", async () => {
    const { opportunities } = await load();
    const item = opportunities.find(({ ref }) => ref === "sin-fecha")!;
    show(() => <DetailPage item={item} />);
    expect(await screen.findByRole("heading", { name: "Sobre esta oportunidad" })).toBeTruthy();
    expect(screen.getByText("Público ficticio")).toBeTruthy();
    expect(screen.getByText("Requisito ficticio")).toBeTruthy();
    expect(screen.getByText("Examen ficticio")).toBeTruthy();
    expect(screen.getAllByText("Por confirmar").length).toBeGreaterThanOrEqual(3);
    expect(
      screen.getByRole("link", { name: /Ir a la fuente oficial/ }).getAttribute("target"),
    ).toBe("_blank");
    expect(screen.getByText(/no recibe postulaciones/)).toBeTruthy();
  });

  it("la institución sin coordenadas lo dice", async () => {
    const { schools } = await load();
    const item = schools.find(({ ref }) => ref === "sin-punto")!;
    show(() => <DetailPage item={item} />);
    expect(await screen.findByText("Ubicación no disponible.")).toBeTruthy();
    expect(screen.getByText("Universidad")).toBeTruthy();
  });

  it("una oportunidad no va al mapa y la vencida deja de ser actual", async () => {
    const { opportunities, schools } = await load();
    const get = (slug: string) => opportunities.find(({ ref }) => ref === slug)!;
    expect(mapKind(get("abierta"))).toBeNull();
    expect(mapKind(schools[0]!)).toBe("institution");
    expect(isCurrent(get("vencida"), Date.now())).toBe(false);
    expect(isCurrent(get("abierta"), Date.now())).toBe(true);
  });

  it("cierra en el momento exacto y descarta filtros inválidos", async () => {
    const at = Date.parse("2027-01-15T13:00:00Z");
    const dates = { opensAt: null, closesAt: "2027-01-15T08:00:00-05:00" };
    expect(educationStatus(dates, at - 1)).toBe("vigente");
    expect(educationStatus(dates, at)).toBe("cerrada");
    expect(educationSearchSchema.parse({ vigencia: "x", formato: 3, nivel: "A B" })).toEqual({});
    const { opportunities } = await load();
    const national = opportunities.find(({ ref }) => ref === "abierta")!;
    // Lo nacional vale en cualquier distrito.
    expect(matchesOpportunity(national, { distrito: "huanuco" }, "", Date.now())).toBe(true);
  });
});

describe("panel de educación", () => {
  it("lo abren los roles editoriales, no moderación", () => {
    for (const role of ["admin", "editor", "verifier", "analyst"] as const)
      expect(canOpen([role], "education")).toBe(true);
    expect(canOpen(["moderator"], "education")).toBe(false);
    expect(canOpen(["source_operator"], "education")).toBe(false);
  });

  it("revisa fechas y completa lo técnico", () => {
    expect(() =>
      withDetails("opportunities", { opens_at: from(5), closes_at: from(1) }, undefined),
    ).toThrow(/posterior al inicio/);
    const values = {
      official_url: "https://www.gob.pe/x",
      source_url: null,
      phone: null,
      opening_hours: null,
      verified_on: null,
      latitude: null,
      longitude: null,
    };
    expect(withDetails("schools", values, undefined)).toMatchObject({
      place_type: "education",
      source_url: "https://www.gob.pe/x",
      location_source: null,
    });
    expect(() => withDetails("schools", { ...values, phone: "062 000000" }, undefined)).toThrow(
      /fecha/,
    );
  });

  it("explica el duplicado con palabras", () => {
    expect(
      toPanelError({
        code: "23505",
        message: 'duplicate key value violates unique constraint "services_education_unique"',
      }).message,
    ).toMatch(/Ya hay una oportunidad/);
  });
});
