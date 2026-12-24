// Lo que comparte fecha o nombre sale siempre en el mismo orden. Todos los datos son ficticios.
// La base puede entregar los empates en cualquier orden: aquí se simulan todas las llegadas.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HomePage } from "@/components/nexociudad/home-page";
import { MapPage } from "@/components/nexociudad/map-page";
import { SearchPage } from "@/components/nexociudad/pages";
import { PowerPage } from "@/components/nexociudad/power-page";
import { CityProvider } from "@/components/nexociudad/shared";
import { WorksPage } from "@/components/nexociudad/works-page";
import {
  fetchCityContent,
  fetchFacilities,
  searchItems,
  steadyOrder,
  type CityItem,
} from "@/lib/city-content";
import { mapItems } from "@/lib/map-items";
import { splitPower } from "@/lib/power";
import { isWork, splitWorks } from "@/lib/works";

const config = { url: "http://prueba.test", publishableKey: "clave-ficticia" };
const now = Date.parse("2026-12-20T15:00:00Z");
const same = "2026-12-18T15:00:00Z";
type Row = Record<string, unknown>;

/** Ordena como la base: solo por lo que se pide. Lo que empata queda como llegó. */
function sorted(rows: Row[], order: string): Row[] {
  const keys = order.split(",").map((part) => part.split("."));
  return [...rows].sort((a, b) => {
    for (const [name = "", way] of keys) {
      const [x, y] = [String(a[name]), String(b[name])];
      if (x !== y) return (x < y ? -1 : 1) * (way === "desc" ? -1 : 1);
    }
    return 0;
  });
}
function serve(tables: Record<string, Row[]>) {
  vi.stubGlobal("fetch", async (input: string) => {
    const { pathname, searchParams } = new URL(input);
    const rows = tables[pathname.split("/").at(-1)!] ?? [];
    return Response.json(sorted(rows, searchParams.get("order") ?? ""));
  });
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function arrivals<T>(rows: T[]): T[][] {
  if (rows.length < 2) return [rows];
  return rows.flatMap((row, index) =>
    arrivals(rows.filter((_, other) => other !== index)).map((rest) => [row, ...rest]),
  );
}
const base = {
  summary: "Resumen ficticio",
  verification: "official",
  source_url: "https://fuente.example.test/nota",
  source: null,
  district: { name: "Huánuco" },
  updated_at: same,
  latitude: -9.93,
  longitude: -76.24,
  location_verified_on: "2026-12-18",
};
const publication = (slug: string, more: Row = {}): Row => ({
  ...base,
  slug,
  title: "Título ficticio repetido",
  kind: "editorial",
  published_at: same,
  expires_at: null,
  category: { slug: "obras" },
  ...more,
});
const work = (slug: string, more: Row = {}) =>
  publication(slug, { work_type: "puentes", work_state: "ejecucion", checked_at: same, ...more });
const power = (slug: string, power_type: string, more: Row = {}) =>
  publication(slug, { power_type, category: { slug: "electricidad" }, ...more });
const refs = (items: { ref: string }[]) => items.map(({ ref }) => ref);

const content = async () => steadyOrder(await fetchCityContent(config));

/** Los distintos resultados que se ven al cambiar solo el orden de llegada. */
async function results<T>(rows: Row[], table: string, read: () => Promise<T>) {
  const seen = new Map<string, T>();
  for (const arrival of arrivals(rows)) {
    serve({ [table]: arrival });
    const result = await read();
    seen.set(JSON.stringify(result), result);
  }
  return [...seen.values()];
}

describe("con la misma fecha", () => {
  it("Obras: el mismo orden en cada grupo y en las novedades", async () => {
    const rows = ["c", "a", "d", "b"].map((slug) => work(slug));
    const seen = await results(rows, "publications", async () => {
      const { active, latest } = splitWorks((await content()).filter(isWork), now);
      return [refs(active), refs(latest)];
    });
    expect(seen).toEqual([
      [
        ["a", "b", "c", "d"],
        ["a", "b", "c", "d"],
      ],
    ]);
  });

  it("Electricidad: el mismo orden en los avisos y en las guías", async () => {
    const outage = { power_state: "active", occurred_at: same, checked_at: same };
    const rows = [
      power("corte-b", "corte-inesperado", outage),
      power("guia-b", "seguridad"),
      power("corte-a", "corte-inesperado", outage),
      power("guia-a", "seguridad"),
    ];
    const seen = await results(rows, "publications", async () => {
      const { cuts, safety } = splitPower(await content(), now);
      return [refs(cuts), refs(safety)];
    });
    expect(seen).toEqual([
      [
        ["corte-a", "corte-b"],
        ["guia-a", "guia-b"],
      ],
    ]);
  });

  const event = (slug: string) => ({
    ...base,
    slug,
    title: "Evento ficticio",
    starts_at: "2026-12-21T15:00:00Z",
    ends_at: null,
    all_day: false,
    venue_name: null,
    organizer: null,
    place: null,
    category: null,
  });
  const place = (slug: string, more: Row = {}) => ({
    ...base,
    slug,
    name: "Lugar ficticio repetido",
    description: "Descripción ficticia",
    place_type: "culture",
    address: null,
    published_at: same,
    ...more,
  });
  const closure = (id: number) => ({
    ...base,
    id: `00000000-0000-4000-8000-00000000000${id}`,
    street: "Jr. Ficticio",
    reason: "Obra ficticia",
    starts_at: same,
    expires_at: "2026-12-22T15:00:00Z",
    origin: "manual",
  });
  const community = (public_slug: string) => ({
    public_slug,
    public_title: "Aviso ficticio",
    public_summary: "Resumen ficticio",
    public_place: null,
    public_response: null,
    public_event_at: null,
    public_latitude: -9.93,
    public_longitude: -76.24,
    kind: "report",
    status: "published",
    published_at: same,
    resolved_at: null,
    public_updated_at: same,
    district: { name: "Huánuco" },
    category: { slug: "comunidad" },
    topic: null,
  });
  it.each([
    ["publications", [work("c"), work("a"), work("b")]],
    ["events", [event("c"), event("a"), event("b")]],
    ["places", [place("c"), place("a"), place("b")]],
    ["road_closures", [closure(3), closure(1), closure(2)]],
    ["citizen_reports", [community("c"), community("a"), community("b")]],
  ])("Mapa: el mismo orden con lo que llega de %s", async (table, rows) => {
    const seen = await results(rows, table, async () => refs(mapItems(await content(), now)));
    expect(seen).toHaveLength(1);
    expect(seen[0]).toHaveLength(3);
    expect(seen[0]).toEqual([...seen[0]!].sort());
  });

  it("Mapa: los centros de salud con el mismo nombre tampoco bailan", async () => {
    const rows = ["c", "a", "b"].map((slug) =>
      place(slug, { place_type: "health", facility_type: "hospital" }),
    );
    const seen = await results(rows, "places", async () =>
      refs(steadyOrder(await fetchFacilities(config))),
    );
    expect(seen).toEqual([["a", "b", "c"]]);
  });
});

describe("las tres páginas", () => {
  const nothing = () => undefined;
  const outage = { power_state: "active", occurred_at: same, checked_at: same };
  const pages: [string, Row[], (items: CityItem[]) => React.ReactNode][] = [
    [
      "Obras",
      ["c", "a", "b"].map((slug) => work(slug, { title: `Ficha ${slug}` })),
      (items) => <WorksPage initial={{ items, loadedAt: now }} filters={{}} onChange={nothing} />,
    ],
    [
      "Electricidad",
      ["c", "a", "b"].map((slug) =>
        power(slug, "corte-inesperado", { ...outage, title: `Ficha ${slug}` }),
      ),
      (items) => <PowerPage initial={{ items, loadedAt: now }} filters={{}} onChange={nothing} />,
    ],
    [
      "Mapa",
      ["c", "a", "b"].map((slug) => work(slug, { title: `Ficha ${slug}` })),
      (items) => <MapPage initial={{ items, loadedAt: now }} />,
    ],
  ];
  it.each(pages)("%s muestra las fichas igual llegue como llegue", async (_, rows, page) => {
    const seen = new Set<string>();
    for (const arrival of arrivals(rows)) {
      serve({ publications: arrival });
      const items = await fetchCityContent(config);
      const router = createRouter({
        routeTree: createRootRoute({ component: () => page(items) }),
        history: createMemoryHistory(),
      });
      const { container } = render(
        <QueryClientProvider client={new QueryClient()}>
          <CityProvider>
            <RouterProvider router={router as never} />
          </CityProvider>
        </QueryClientProvider>,
      );
      await screen.findAllByText("Ficha a");
      seen.add(container.textContent!.match(/Ficha [abc]/g)!.join());
      cleanup();
    }
    expect([...seen]).toHaveLength(1);
    expect([...seen][0]).toMatch(/^Ficha a,.*Ficha b,.*Ficha c/);
  });
});

describe("la portada", () => {
  /** Las fichas que enseña, en orden. */
  async function home(rows: Row[]) {
    serve({ publications: rows });
    const items = await fetchCityContent(config);
    const router = createRouter({
      routeTree: createRootRoute({
        component: () => <HomePage initial={{ items, loadedAt: now }} />,
      }),
      history: createMemoryHistory(),
    });
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <CityProvider>
          <RouterProvider router={router as never} />
        </CityProvider>
      </QueryClientProvider>,
    );
    await screen.findAllByText(/^Ficha /);
    const shown = container.textContent!.match(/Ficha [a-e]/g)!.join();
    cleanup();
    return shown;
  }
  const titled = (slug: string, more: Row = {}) => work(slug, { title: `Ficha ${slug}`, ...more });

  it("enseña siempre las mismas tres obras aunque empaten cinco", async () => {
    const rows = ["d", "b", "e", "a", "c"].map((slug) => titled(slug));
    for (const start of rows.keys()) {
      const arrival = [...rows.slice(start), ...rows.slice(0, start)];
      expect(await home(arrival)).toBe("Ficha a,Ficha b,Ficha c");
    }
  });

  it("con fechas distintas manda la fecha, no el desempate", async () => {
    const rows = ["a", "b", "c", "d"].map((slug, index) =>
      titled(slug, { published_at: `2026-12-1${index}T15:00:00Z` }),
    );
    expect(await home(rows)).toBe("Ficha d,Ficha c,Ficha b");
  });
});

describe("la búsqueda", () => {
  const search = async (query = "puente") =>
    refs(searchItems(await fetchCityContent(config), query, []));
  const bridge = (slug: string, more: Row = {}) =>
    work(slug, { title: "Puente ficticio", ...more });

  it("con la misma fecha da el mismo orden llegue como llegue", async () => {
    const rows = ["d", "b", "a", "c"].map((slug) => bridge(slug));
    // La base entrega estos empates en 24 órdenes distintos.
    expect(
      await results(rows, "publications", async () => refs(await fetchCityContent(config))),
    ).toHaveLength(24);
    expect(await results(rows, "publications", () => search())).toEqual([["a", "b", "c", "d"]]);
  });

  it("repetida varias veces no cambia", async () => {
    const rows = ["c", "a", "b"].map((slug) => bridge(slug));
    for (let time = 0; time < 10; time += 1) {
      rows.push(rows.shift()!);
      serve({ publications: rows });
      expect(await search()).toEqual(["a", "b", "c"]);
    }
  });

  it("la relevancia y la fecha mandan antes que el desempate", async () => {
    const rows = [
      // Solo lo nombra en el resumen: va detrás, aunque empate en fecha y su dirección sea menor.
      bridge("a", { title: "Obra ficticia", summary: "Cerca del puente" }),
      bridge("d"),
      bridge("c"),
      bridge("b", { published_at: "2026-12-10T15:00:00Z" }),
      bridge("z", { published_at: "2026-12-19T15:00:00Z" }),
    ];
    expect(await results(rows, "publications", () => search())).toEqual([
      ["z", "c", "d", "b", "a"],
    ]);
  });

  it("sin empates queda igual que antes", async () => {
    const rows = ["a", "c", "b"].map((slug, index) =>
      bridge(slug, { published_at: `2026-12-1${index}T15:00:00Z` }),
    );
    expect(await results(rows, "publications", () => search())).toEqual([["b", "c", "a"]]);
    serve({ publications: rows });
    expect(await search()).toEqual(refs(await fetchCityContent(config)));
    expect(await search("inexistente")).toEqual([]);
  });

  /** Lo que enseña la página, en orden. */
  async function page(query: string, rows: Row[]) {
    serve({ publications: rows });
    const items = await fetchCityContent(config);
    const router = createRouter({
      routeTree: createRootRoute({
        component: () => <SearchPage query={query} initial={{ items, loadedAt: now }} />,
      }),
      history: createMemoryHistory(),
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <CityProvider>
          <RouterProvider router={router as never} />
        </CityProvider>
      </QueryClientProvider>,
    );
    const titles = await screen.findAllByRole("heading", { name: /^Ficha / });
    cleanup();
    return titles.map(({ textContent }) => textContent).join();
  }
  const cards = ["d", "h", "b", "f", "a", "g", "c", "e"].map((slug) =>
    work(slug, { title: `Ficha ${slug}` }),
  );
  const names = (slugs: string) => [...slugs].map((slug) => `Ficha ${slug}`).join();
  it.each([
    ["con un tema enseña todos en el mismo orden", "ficha", names("abcdefgh")],
    ["sin un tema enseña siempre las mismas seis novedades", "¿Qué está pasando?", names("abcdef")],
  ])("%s", async (_, query, expected) => {
    for (const start of cards.keys())
      expect(await page(query, [...cards.slice(start), ...cards.slice(0, start)])).toBe(expected);
  });
});

describe("sin empates", () => {
  it("no mueve nada: servicios, lugares y fechas distintas siguen donde estaban", async () => {
    const service = (slug: string, name: string) => ({
      ...base,
      slug,
      name,
      requirements: [],
      schedule: null,
      cost: null,
      phone: null,
      email: null,
      website_url: null,
      published_at: same,
      category: { slug: "tramites" },
      place: null,
    });
    serve({
      publications: [work("z"), work("b", { published_at: "2026-12-19T15:00:00Z" })],
      // Misma fecha y distinto nombre: ya mandaba el nombre.
      services: [service("z", "Agua"), service("a", "Luz")],
    });
    const before = await fetchCityContent(config);
    expect(refs(before)).toEqual(["b", "z", "z", "a"]);
    expect(steadyOrder(before)).toEqual(before);
  });

  it("manda la fecha de siempre, no el desempate", async () => {
    const rows = [
      work("a", { published_at: "2026-12-10T15:00:00Z" }),
      work("b", { published_at: "2026-12-12T15:00:00Z" }),
      work("c", { published_at: "2026-12-11T15:00:00Z" }),
    ];
    const seen = await results(rows, "publications", async () => refs(await content()));
    expect(seen).toEqual([["b", "c", "a"]]);
  });

  it("el desempate solo decide dentro de cada fecha", async () => {
    const rows = [
      work("d"),
      work("a", { published_at: "2026-12-10T15:00:00Z" }),
      work("c"),
      work("e", { published_at: "2026-12-19T15:00:00Z" }),
    ];
    const seen = await results(rows, "publications", async () => refs(await content()));
    expect(seen).toEqual([["e", "c", "d", "a"]]);
  });
});
