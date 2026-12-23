// NC-OBRAS-001. Obras, calles y entidades ficticias: solo existen en esta prueba.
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
import { CityProvider, PostCard } from "@/components/nexociudad/shared";
import { WorksPage } from "@/components/nexociudad/works-page";
import { fetchCityContent, fetchNews, filterByDistrict } from "@/lib/city-content";
import { isActiveNow, mapKind, stateLabel } from "@/lib/map-items";
import { contentTypes, fieldValue, withDetails } from "@/lib/panel/content";
import { toPanelError } from "@/lib/panel/errors";
import { canEditContent, canOpen } from "@/lib/panel/permissions";
import {
  isWork,
  readDocuments,
  WORK_NOTICE,
  workSearchSchema,
  workState,
  workStateLabel,
  workTone,
  type WorkFilters,
  type WorkItem,
} from "@/lib/works";

import { expectEmptyNotice } from "./heading-order";

const from = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const row = (slug: string, more: object = {}) => ({
  verification: "official",
  source_url: "https://www.gob.pe/ficticio",
  source: null,
  updated_at: from(-1),
  published_at: from(-3),
  slug,
  title: `Obra ficticia ${slug}`,
  summary: "Resumen ficticio de prueba",
  kind: "editorial",
  expires_at: null,
  occurred_at: "2026-02-01T05:00:00Z",
  verified_on: "2026-12-22",
  checked_at: from(-1),
  category: { slug: "obras" },
  district: { name: "Huánuco" },
  work_type: "pistas-veredas",
  work_state: "ejecucion",
  institution: "Entidad Ficticia Uno",
  affected_area: null,
  latitude: -9.93,
  longitude: -76.24,
  location_verified_on: "2026-12-22",
  ...more,
});
const unplaced = { latitude: null, longitude: null, location_verified_on: null };

let publications: object[];
let asked: string[];
let fails = false;
beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  Element.prototype.scrollIntoView = vi.fn();
  fails = false;
  asked = [];
  publications = [
    row("activa", {
      affected_area: "Jirón Ficticio, cuadras 1 a 3",
      progress: 80,
      progress_on: "2026-12-07",
      amount: 303292.54,
      amount_kind: "inversion",
      documents: ["Acta de inicio | https://www.gob.pe/acta.pdf"],
    }),
    row("parada", { work_state: "paralizada", work_type: "puentes", ...unplaced }),
    row("lista", {
      work_state: "culminada",
      work_type: "deporte",
      district: { name: "Ambo" },
      institution: "Entidad Ficticia Dos",
      checked_at: from(-200),
      ...unplaced,
    }),
    row("en-duda", { work_state: null, ...unplaced }),
    row("olvidada", { checked_at: from(-120) }),
  ];
  vi.stubGlobal("fetch", async (input: string) => {
    asked.push(decodeURIComponent(input));
    const name = new URL(input).pathname.split("/").at(-1);
    return fails
      ? Response.json({}, { status: 500 })
      : Response.json(name === "publications" ? publications : []);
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
function Page({ start = {} }: { start?: WorkFilters }) {
  const [filters, setFilters] = useState<WorkFilters>(start);
  return <WorksPage filters={filters} onChange={setFilters} />;
}
const card = async (slug: string) =>
  (await screen.findByRole("heading", { level: 3, name: `Obra ficticia ${slug}` })).closest(
    "article",
  )!;
const titles = () =>
  screen
    .queryAllByRole("heading", { level: 3, name: /^Obra ficticia/ })
    .map(({ textContent }) => textContent!.replace("Obra ficticia ", ""))
    .sort();
const load = async () => {
  const items = (await fetchCityContent()).filter(isWork);
  return Object.fromEntries(items.map((item) => [item.ref, item])) as Record<string, WorkItem>;
};

describe("Estado de una obra", () => {
  it("no afirma lo que la fuente no confirma ni lo que nadie ha revisado", async () => {
    const works = await load();
    const now = Date.now();
    expect(workStateLabel(works["activa"]!, now)).toBe("En ejecución");
    expect(workStateLabel(works["en-duda"]!, now)).toBe("Estado pendiente de verificación oficial");
    expect(workStateLabel(works["olvidada"]!, now)).toBe("Sin información actualizada");
    // Una obra terminada no deja de estarlo por no revisarla.
    expect(workState(works["lista"]!, now)).toBe("culminada");
  });

  it("cada familia tiene su color y el mapa solo recibe puntos comprobados", async () => {
    expect(
      (["expediente", "contratacion", "ejecucion", "suspendida", "culminada", null] as const).map(
        workTone,
      ),
    ).toEqual(["planned", "hiring", "active", "stopped", "done", "unknown"]);
    const works = await load();
    expect(mapKind(works["activa"]!)).toBe("work");
    expect(works["parada"]!.point).toBeNull();
    expect(isActiveNow(works["activa"]!, Date.now())).toBe(true);
    expect(isActiveNow(works["parada"]!, Date.now())).toBe(false);
    expect(stateLabel(works["parada"]!, Date.now())).toBe("Paralizada");
  });

  it("sin distrito no se presenta como de toda la ciudad", async () => {
    publications = [row("lejana", { district: null, work_site: "Provincia Ficticia" })];
    const works = await load();
    expect(filterByDistrict([works["lejana"]!], "Amarilis")).toEqual([]);
    show(() => <PostCard item={works["lejana"]!} />);
    expect(await screen.findByText("Provincia Ficticia")).toBeInTheDocument();
    expect(screen.queryByText("Toda la ciudad")).toBeNull();
  });

  it("no sale en Noticias y descarta documentos mal escritos", async () => {
    const works = await load();
    expect(works["activa"]!.news?.isNews).toBe(false);
    await fetchNews();
    expect(asked.at(-1)).toContain("work_type=is.null");
    expect(readDocuments(["Acta | https://a.test/x", "sin enlace", "Malo | javascript:1"])).toEqual(
      [{ title: "Acta", url: "https://a.test/x" }],
    );
  });
});

describe("Página de Obras", () => {
  it("reparte cada obra en una sola sección, con su estado escrito", async () => {
    show(() => <Page />);
    expect(within(await card("activa")).getByText("En ejecución")).toBeInTheDocument();
    expect(titles()).toEqual(["activa", "en-duda", "lista", "olvidada", "parada"]);
    const section = (name: string) =>
      screen.getByRole("heading", { level: 2, name }).closest("section")!;
    expect(section("Obras en ejecución")).toContainElement(await card("activa"));
    expect(section("Obras paralizadas o suspendidas")).toContainElement(await card("parada"));
    expect(section("Obras culminadas")).toContainElement(await card("lista"));
    expect(section("Sin confirmar o canceladas")).toContainElement(await card("en-duda"));
    expect(
      within(section("Obras que afectan calles")).getByText("Jirón Ficticio, cuadras 1 a 3"),
    ).toBeInTheDocument();
    expect(
      within(section("Últimas actualizaciones")).getAllByRole("link", { name: /^Obra ficticia/ }),
    ).toHaveLength(5);
    expect(screen.getByText(WORK_NOTICE)).toBeInTheDocument();
  });

  it("muestra el avance con su fecha y no lo inventa donde falta", async () => {
    show(() => <Page />);
    const active = within(await card("activa"));
    expect(active.getByText("80 %")).toBeInTheDocument();
    expect(active.getByText(/según la entidad, al .*7.*diciembre|al 7 dic/i)).toBeInTheDocument();
    expect(within(await card("parada")).queryByText(/de avance/)).toBeNull();
  });

  it("sin coordenadas lo dice y no ofrece verla en el mapa", async () => {
    show(() => <Page />);
    const stopped = within(await card("parada"));
    expect(stopped.getByText("Ubicación exacta no disponible")).toBeInTheDocument();
    expect(stopped.queryByRole("button", { name: /Ver en el mapa/ })).toBeNull();
    expect(
      within(await card("activa")).getByRole("button", {
        name: "Ver en el mapa: Obra ficticia activa",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^3 obras no están en el mapa/)).toBeInTheDocument();
  });

  it("combina filtros, avisa si no queda nada y deja quitarlos", async () => {
    show(() => <Page />);
    await card("activa");
    const pick = (label: string, value: string) =>
      fireEvent.change(screen.getByRole("combobox", { name: label }), { target: { value } });
    pick("Tipo de obra", "deporte");
    expect(titles()).toEqual(["lista"]);
    pick("Distrito", "ambo");
    pick("Estado", "culminada");
    expect(titles()).toEqual(["lista"]);
    expect(screen.getByRole("status")).toHaveTextContent("1 obra con estos filtros");
    pick("Estado", "paralizada");
    expect(titles()).toEqual([]);
    expect(screen.getByText("Ninguna obra con estos filtros")).toBeInTheDocument();
    expectEmptyNotice("Ninguna obra con estos filtros", 2);
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
    expect(titles()).toHaveLength(5);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "jiron ficticio" } });
    expect(titles()).toEqual(["activa"]);
  });

  it("filtra por entidad, año y ubicación, y omite valores que no existen", async () => {
    show(() => <Page start={{ entidad: "entidad-ficticia-dos", anio: 2026, tema: "no-existe" }} />);
    await card("lista");
    expect(titles()).toEqual(["lista"]);
    cleanup();
    show(() => <Page start={{ punto: "si" }} />);
    await card("activa");
    expect(titles()).toEqual(["activa", "olvidada"]);
    expect(workSearchSchema.parse({ etapa: "terminada", anio: "x", punto: 3 })).toEqual({});
  });

  it("sin obras lo explica y ofrece dónde comprobarlo; si falla, deja reintentar", async () => {
    publications = [];
    show(() => <Page />);
    expect(await screen.findByText("Aún no hay obras publicadas")).toBeInTheDocument();
    expect(screen.queryByRole("search", { name: "Buscar obras" })).toBeNull();
    expect(screen.getByRole("link", { name: /INVIERTE.pe/ })).toBeInTheDocument();
    cleanup();
    fails = true;
    show(() => <Page />);
    expect(await screen.findByRole("button", { name: /reintentar|intentar/i })).toBeInTheDocument();
    expect(screen.queryByText("Aún no hay obras publicadas")).toBeNull();
  });
});

describe("Ficha de una obra", () => {
  it("muestra lo oficial y nombra una vez lo que la fuente no informa", async () => {
    const works = await load();
    show(() => <DetailPage item={works["activa"]!} />);
    expect(await screen.findByText("S/ 303,292.54")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Acta de inicio/ })).toHaveAttribute(
      "href",
      "https://www.gob.pe/acta.pdf",
    );
    expect(screen.getByRole("link", { name: /Cómo llegar/ })).toBeInTheDocument();
    expect(screen.getByText(/^La fuente no informa: .*contratista/)).toBeInTheDocument();
    expect(screen.getByText(WORK_NOTICE)).toBeInTheDocument();
  });

  it("sin punto no guía a ningún lado", async () => {
    const works = await load();
    show(() => <DetailPage item={works["parada"]!} />);
    expect(await screen.findByText("Ubicación exacta no disponible.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Cómo llegar/ })).toBeNull();
  });
});

describe("Panel de Obras", () => {
  const form = (more: object = {}) => ({
    institution: "Gobierno Regional Huánuco",
    occurred_at: "2026-03-01",
    due_on: null,
    progress: null,
    progress_on: null,
    amount: null,
    amount_kind: null,
    investment_code: null,
    documents: [],
    latitude: null,
    longitude: null,
    ...more,
  });

  it("completa lo técnico y anota la revisión solo al crearla", () => {
    const created = withDetails("works", form());
    expect(created).toMatchObject({
      occurred_at: "2026-03-01T05:00:00.000Z",
      origin: "regional_government",
      documents: null,
      location_verified_on: null,
    });
    expect(created["checked_at"]).toEqual(expect.any(String));
    expect(withDetails("works", form(), { consulted_on: "2026-01-01" })).not.toHaveProperty(
      "checked_at",
    );
    const start = contentTypes.works.fields.find(({ name }) => name === "occurred_at")!;
    expect(fieldValue(start, { occurred_at: "2026-03-01T05:00:00+00:00" })).toBe("2026-03-01");
  });

  it("rechaza avances sin fecha o futuros, montos sin tipo y datos mal escritos", () => {
    for (const bad of [
      { progress: 50 },
      { progress: 50, progress_on: "2999-01-01" },
      { amount: 10 },
      { due_on: "2026-01-01" },
      { investment_code: "ABC12" },
      { documents: ["sin enlace"] },
    ])
      expect(() => withDetails("works", form(bad))).toThrow();
  });

  it("explica una obra duplicada o sin fuente oficial", () => {
    const message = (name: string) =>
      toPanelError({ code: "23505", message: `violates constraint "${name}"` }).message;
    expect(message("publications_work_code_unique")).toContain("ya está registrada");
    expect(message("publications_work_title_unique")).toContain("ya está registrada");
    expect(
      toPanelError({ code: "23514", message: 'violates "publications_work_official"' }).message,
    ).toContain("fuente oficial");
  });

  it("solo abre y edita quien corresponde", () => {
    expect(canOpen(["admin"], "works")).toBe(true);
    expect(canOpen(["moderator"], "works")).toBe(false);
    expect(canEditContent(["editor"], "published")).toBe(false);
    expect(canEditContent(["analyst"], "draft")).toBe(false);
  });
});
