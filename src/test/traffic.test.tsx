// NC-TRANSITO-001. Vías, rutas y reportes ficticios: solo existen en esta prueba.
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
import { CityProvider } from "@/components/nexociudad/shared";
import { canDrive, TrafficPage } from "@/components/nexociudad/traffic-page";
import { fetchCityContent } from "@/lib/city-content";
import { mapKind } from "@/lib/map-items";
import { withDetails } from "@/lib/panel/content";
import { canOpen } from "@/lib/panel/permissions";
import {
  ago,
  roadCode,
  roadTone,
  splitTraffic,
  trustLabel,
  type TrafficFilters,
} from "@/lib/traffic";

const from = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const common = {
  verification: "official",
  source_url: "https://www.gob.pe/ficticio",
  source: null,
  updated_at: from(-1),
  published_at: from(-3),
};
const incident = (slug: string, more: object = {}) => ({
  ...common,
  slug,
  title: `Vía ficticia ${slug}`,
  summary: "Resumen ficticio de prueba",
  kind: "editorial",
  expires_at: from(24),
  occurred_at: from(-5),
  verified_on: "2026-12-22",
  category: { slug: "transito" },
  district: { name: "Huánuco" },
  incident_type: "restriccion",
  road_state: "restringida",
  road_scope: "urbana",
  road_name: "Jirón Ficticio",
  cause: "Causa ficticia",
  detour: null,
  latitude: -9.93,
  longitude: -76.24,
  location_verified_on: "2026-12-22",
  ...more,
});
const report = (slug: string, more: object = {}) => ({
  public_slug: slug,
  public_title: `Reporte ficticio ${slug}`,
  public_summary: "Resumen ficticio de prueba",
  public_place: "Jirón Ficticio",
  public_response: null,
  public_event_at: null,
  public_latitude: null,
  public_longitude: null,
  kind: "report",
  status: "published",
  published_at: from(-2),
  resolved_at: null,
  public_updated_at: null,
  district: { name: "Huánuco" },
  category: { slug: "transito" },
  topic: { slug: "congestion", label: "Congestión" },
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
    publications: [
      incident("normal", { road_state: "normal", incident_type: "estado-via" }),
      incident("restringida"),
      incident("interrumpida", { road_state: "interrumpida", incident_type: "cierre" }),
      incident("desvio", {
        incident_type: "desvio",
        detour: "Por el jirón ficticio paralelo",
        district: { name: "Amarilis" },
      }),
      incident("obra", { incident_type: "obra", location_verified_on: null }),
      incident("nacional", {
        incident_type: "accidente",
        road_scope: "nacional",
        road_name: "PE-5N, sector ficticio",
        district: null,
        location_verified_on: null,
      }),
      incident("vencida", { expires_at: from(-1) }),
    ],
    citizen_reports: [report("abierto"), report("resuelto", { status: "resolved" })],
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
function Page({ start = {} }: { start?: TrafficFilters }) {
  const [filters, setFilters] = useState<TrafficFilters>(start);
  return <TrafficPage filters={filters} onChange={setFilters} />;
}
const load = async () => splitTraffic(await fetchCityContent(), Date.now());
const card = async (slug: string) =>
  (await screen.findByRole("heading", { name: `Vía ficticia ${slug}` })).closest("article")!;

describe("página de tránsito", () => {
  it("ordena por gravedad y dice con palabras si se puede pasar", async () => {
    show(() => <Page />);
    const closed = await card("interrumpida");
    expect(within(closed).getByText("Vía interrumpida")).toBeTruthy();
    expect(within(closed).getByText("Cierre temporal")).toBeTruthy();
    expect(within(await card("restringida")).getByText("Paso restringido")).toBeTruthy();
    expect(within(await card("normal")).getByText("Vía transitable")).toBeTruthy();
    expect(within(await card("obra")).getByText("Obra vial")).toBeTruthy();
    const titles = screen
      .getAllByRole("heading", { level: 4 })
      .map(({ textContent }) => textContent);
    expect(titles[0]).toBe("Vía ficticia interrumpida");
    expect(document.body.textContent).not.toMatch(/en tiempo real/i);
  });

  it("muestra fuente, causa, vigencia y actualización", async () => {
    show(() => <Page />);
    const box = await card("restringida");
    expect(within(box).getByText("Información oficial", { exact: false })).toBeTruthy();
    expect(
      within(box)
        .getByRole("link", { name: /gob\.pe/ })
        .getAttribute("href"),
    ).toBe("https://www.gob.pe/ficticio");
    expect(within(box).getByText("Causa ficticia")).toBeTruthy();
    expect(within(box).getByText("Vigente hasta")).toBeTruthy();
    expect(within(box).getByText("Actualizado hace 3 h")).toBeTruthy();
  });

  it("lo vencido desaparece solo", async () => {
    show(() => <Page />);
    await card("normal");
    expect(screen.queryByText("Vía ficticia vencida")).toBeNull();
  });

  it("separa las rutas nacionales y no les supone un distrito", async () => {
    show(() => <Page />);
    const box = await card("nacional");
    expect(within(box).getByText("PE-5N")).toBeTruthy();
    expect(within(box).getByText("Distrito por precisar")).toBeTruthy();
    expect(within(box).getByText(/Ubicación pendiente/)).toBeTruthy();
    expect(within(box).queryByRole("button", { name: /Ver en el mapa/ })).toBeNull();
    const group = screen.getByRole("heading", { level: 3, name: "Calles de la ciudad" });
    expect(group.parentElement!.contains(box)).toBe(false);
  });

  it("el reporte ciudadano sale aparte, como pendiente, y el resuelto no sale", async () => {
    show(() => <Page />);
    const group = (
      await screen.findByRole("heading", {
        name: "Reportes ciudadanos pendientes de confirmación",
      })
    ).parentElement!;
    expect(within(group).getByText("Pendiente de confirmación")).toBeTruthy();
    expect(within(group).getByText(/Reportado por la comunidad/)).toBeTruthy();
    expect(screen.queryByText("Reporte ficticio resuelto")).toBeNull();
  });

  it("filtra por distrito, tipo, ámbito y texto", async () => {
    show(() => <Page />);
    await card("desvio");
    const titles = () =>
      screen.queryAllByRole("heading", { level: 4 }).map(({ textContent }) => textContent);
    fireEvent.change(screen.getByLabelText("Distrito"), { target: { value: "amarilis" } });
    expect(titles()).toEqual(["Vía ficticia desvio"]);
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
    const type = screen.getByRole("button", { name: /Obra vial/ });
    fireEvent.click(type);
    expect(type.getAttribute("aria-pressed")).toBe("true");
    expect(titles()).toEqual(["Vía ficticia obra"]);
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
    fireEvent.change(screen.getByLabelText("Ámbito de la vía"), { target: { value: "nacional" } });
    expect(titles()).toEqual(["Vía ficticia nacional"]);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    expect(screen.getByText("Ninguna vía con estos filtros")).toBeTruthy();
  });

  it("el mapa solo lleva puntos comprobados; Escape cierra la ficha y devuelve el foco", async () => {
    show(() => <Page />);
    const pin = await screen.findByRole(
      "button",
      { name: "Vía interrumpida: Vía ficticia interrumpida" },
      { timeout: 12_000 },
    );
    expect(screen.queryByRole("button", { name: /: Vía ficticia obra/ })).toBeNull();
    fireEvent.click(pin);
    const popup = screen.getByRole("dialog", { name: "Vía ficticia interrumpida" });
    expect(document.activeElement).toBe(popup);
    // No se guía a nadie hacia una vía cerrada.
    expect(within(popup).queryByRole("link", { name: /Cómo llegar/ })).toBeNull();
    fireEvent.keyDown(popup, { key: "Escape" });
    expect(document.activeElement).toBe(pin);
    fireEvent.click(screen.getByRole("button", { name: "Paso restringido: Vía ficticia desvio" }));
    expect(
      within(screen.getByRole("dialog"))
        .getByRole("link", { name: /Cómo llegar/ })
        .getAttribute("href"),
    ).toContain("-9.93");
  });

  it("sin datos sigue siendo útil, y avisa si falla", async () => {
    tables = {};
    show(() => <Page />);
    expect(await screen.findByText(/No tenemos incidencias comprobadas/)).toBeTruthy();
    expect(screen.getByText(/Todavía no publicamos rutas ni terminales/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Alertas viales de SUTRAN/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Llamar al 110/ }).getAttribute("href")).toBe(
      "tel:110",
    );
    expect(screen.getByRole("link", { name: "Accidente" }).getAttribute("href")).toContain(
      "tema=accidente-transito",
    );
    cleanup();
    fails = true;
    show(() => <Page />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByText(/No tenemos incidencias/)).toBeNull();
  });

  it("muestra rutas y terminales sin rellenar lo que falta", async () => {
    tables = {
      services: [
        {
          ...common,
          slug: "ruta",
          name: "Ruta ficticia",
          summary: "Resumen ficticio",
          requirements: [],
          schedule: null,
          cost: null,
          phone: null,
          email: null,
          website_url: null,
          place: null,
          district: null,
          category: { slug: "transito" },
          transport_type: "combi",
          operator: "Empresa ficticia",
          origin: "Origen ficticio",
          destination: "Destino ficticio",
          stops: ["Paradero A", "Paradero B"],
          verified_on: "2026-12-22",
        },
      ],
      places: [
        {
          ...common,
          slug: "terminal",
          name: "Terminal ficticio",
          description: "",
          place_type: "transport",
          transport_kind: "terminal",
          address: "Jirón Ficticio 1",
          latitude: -9.93,
          longitude: -76.24,
          location_verified_on: "2026-12-22",
          verified_on: "2026-12-22",
          phone: "062 000000",
          district: { name: "Huánuco", slug: "huanuco", province: null },
        },
      ],
    };
    show(() => <Page />);
    const route = (await screen.findByRole("heading", { name: "Ruta ficticia" })).closest(
      "article",
    )!;
    expect(within(route).getByText("Paradero A · Paradero B")).toBeTruthy();
    expect(within(route).getAllByText("La fuente no lo indica")).toHaveLength(3);
    const terminal = screen.getByRole("heading", { name: "Terminal ficticio" }).closest("article")!;
    expect(within(terminal).getByRole("link", { name: /Cómo llegar/ })).toBeTruthy();
    expect(within(terminal).getByRole("link", { name: /Llamar/ })).toBeTruthy();
    const { routes, terminals } = await load();
    expect(mapKind(routes[0]!)).toBeNull();
    expect(mapKind(terminals[0]!)).toBe("place");
  });
});

describe("ficha y reglas", () => {
  it("la ficha explica el desvío y no es una noticia", async () => {
    const { roads } = await load();
    const item = roads.find(({ ref }) => ref === "desvio")!;
    expect(item.news?.isNews).toBe(false);
    show(() => <DetailPage item={item} />);
    expect(await screen.findByRole("heading", { name: "Sobre esta vía" })).toBeTruthy();
    expect(screen.getByText("Por el jirón ficticio paralelo", { exact: false })).toBeTruthy();
    expect(screen.getByText("Paso restringido")).toBeTruthy();
    expect(screen.getByText(/Obedece siempre la señalización/)).toBeTruthy();
  });

  it("un cierre por reporte no se presenta como oficial", async () => {
    tables = {
      road_closures: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          street: "Jirón Ficticio",
          reason: "Motivo ficticio",
          latitude: null,
          longitude: null,
          starts_at: from(-1),
          expires_at: from(5),
          updated_at: from(-1),
          origin: "citizen_report",
          district: { name: "Huánuco" },
          source: null,
        },
      ],
    };
    const [closure] = (await load()).roads;
    expect(trustLabel(closure!)).toBe("Reportado por la comunidad y revisado por el equipo");
    expect(roadTone(closure!.traffic)).toBe("closed");
    expect(canDrive(closure!)).toBe(false);
  });

  it("colores, códigos y horas", () => {
    const base = { type: "obra", state: "restringida" } as never;
    expect(roadTone(base)).toBe("works");
    expect(roadTone({ ...(base as object), state: "interrumpida" } as never)).toBe("closed");
    expect(roadCode("PE-12A, Huacrachuco")).toBe("PE-12A");
    expect(roadCode("Jirón Ficticio")).toBeNull();
    const now = Date.now();
    expect(ago(new Date(now - 5 * 60_000).toISOString(), now)).toBe("hace 5 min");
    expect(ago(new Date(now - 49 * 3_600_000).toISOString(), now)).toBe("hace 2 días");
  });

  it("el panel exige lo imprescindible y completa lo demás", () => {
    const values = {
      incident_type: "restriccion",
      road_state: "restringida",
      road_scope: "nacional",
      road_name: "PE-5N",
      occurred_at: from(-1),
      expires_at: from(5),
      detour: null,
      route_path: null,
      latitude: null,
      longitude: null,
      verified_on: "2026-12-22",
    };
    expect(withDetails("incidents", values)).toMatchObject({
      kind: "editorial",
      location_verified_on: null,
    });
    expect(withDetails("incidents", { ...values, latitude: -9.9, longitude: -76.2 })).toMatchObject(
      { location_verified_on: "2026-12-22" },
    );
    expect(() => withDetails("incidents", { ...values, expires_at: null })).toThrow(/hasta cuándo/);
    expect(() => withDetails("incidents", { ...values, expires_at: from(-3) })).toThrow(
      /posterior/,
    );
    expect(() => withDetails("incidents", { ...values, incident_type: "desvio" })).toThrow(/dónde/);
    expect(
      withDetails("incidents", {
        ...values,
        incident_type: "recomendacion",
        road_state: null,
        expires_at: null,
      }),
    ).toMatchObject({ kind: "guide" });
    expect(() =>
      withDetails("terminals", {
        phone: "062 000000",
        official_url: null,
        verified_on: null,
        opening_hours: null,
        latitude: null,
        longitude: null,
      }),
    ).toThrow(/página oficial/);
    expect(canOpen(["moderator"], "traffic")).toBe(false);
    expect(canOpen(["verifier"], "traffic")).toBe(true);
  });
});
