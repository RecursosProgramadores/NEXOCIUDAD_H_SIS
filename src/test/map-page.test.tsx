import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import {
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MapPage } from "@/components/nexociudad/map-page";
import { CityProvider } from "@/components/nexociudad/shared";
import { fetchCityContent } from "@/lib/city-content";
import { ALL_DISTRICTS } from "@/lib/district-choice";
import { cityCenter, getMapConfig } from "@/lib/map-config";
import { filterMapItems, mapItems, mapKinds, type MapFilters } from "@/lib/map-items";

const now = Date.now();
const HOUR = 3_600_000;
const iso = (hours: number) => new Date(now + hours * HOUR).toISOString();
const base = {
  summary: "Resumen ficticio de prueba",
  verification: "verified",
  source_url: "https://fuente.example.test/nota",
  updated_at: "2026-12-20T15:00:00Z",
  source: null,
};
const venue = { name: "Local ficticio", address: null, latitude: -9.95, longitude: -76.24 };
const closure = (n: number, street: string, more: object = {}) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  street,
  reason: "Obra ficticia",
  latitude: -9.93,
  longitude: -76.24,
  starts_at: iso(-2),
  expires_at: iso(2),
  updated_at: iso(-1),
  origin: "citizen_report",
  district: { name: "Huánuco" },
  source: null,
  ...more,
});
const publication = (slug: string, title: string, category: string) => ({
  ...base,
  slug,
  title,
  kind: "editorial",
  published_at: iso(-5),
  expires_at: null,
  category: { slug: category },
  district: { name: "Amarilis" },
});
const event = (slug: string, title: string, starts: number) => ({
  ...base,
  slug,
  title,
  starts_at: iso(starts),
  ends_at: iso(starts + 3),
  all_day: false,
  venue_name: null,
  organizer: null,
  category: { slug: "eventos" },
  district: { name: "Amarilis" },
  place: venue,
});
const rows: Record<string, unknown[]> = {
  citizen_reports: [],
  road_closures: [
    closure(1, "Jr. Vigente"),
    closure(2, "Jr. Sin Punto", { latitude: null, longitude: null }),
    // La base no los entrega; si llegaran por un fallo, tampoco deben verse.
    closure(3, "Jr. Vencido", { expires_at: iso(-1) }),
    closure(4, "Jr. Futuro", { starts_at: iso(1) }),
  ],
  publications: [
    publication("corte", "Alerta ficticia", "alertas"),
    publication("nota", "Noticia ficticia", "noticias"),
  ],
  events: [event("ahora", "Taller en curso", -1), event("luego", "Feria próxima", 48)],
  services: [
    {
      ...base,
      slug: "ventanilla",
      name: "Ventanilla ficticia",
      requirements: [],
      schedule: null,
      cost: null,
      phone: null,
      email: null,
      website_url: null,
      published_at: iso(-50),
      category: { slug: "agua" },
      district: { name: "Amarilis" },
      place: venue,
    },
  ],
  places: [
    {
      ...base,
      summary: undefined,
      slug: "mirador",
      name: "Mirador ficticio",
      description: "",
      place_type: "tourism",
      address: "Cerro ficticio s/n",
      latitude: -9.94,
      longitude: -76.25,
      published_at: iso(-90),
      district: { name: "Huánuco" },
    },
  ],
};
let answer: (table: string) => Response;

// Dibujar esta página y buscar en ella es lento en jsdom si toda la batería corre a la vez.
vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: 12_000 });

beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  answer = (table) => Response.json(rows[table]);
  vi.stubGlobal("fetch", async (input: string) =>
    answer(new URL(input).pathname.split("/").at(-1) ?? ""),
  );
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function renderMap() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <CityProvider>
          <MapPage />
        </CityProvider>
      ),
    }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
}
const list = () => within(screen.getByRole("region", { name: "Lista" }));
const titles = () =>
  list()
    .getAllByRole("listitem")
    .map((row) => within(row).getAllByRole("link")[0]?.textContent);

describe("Reglas del mapa", () => {
  const all: MapFilters = {
    kinds: new Set(mapKinds),
    district: ALL_DISTRICTS,
    category: "",
    activeOnly: false,
  };
  const refs = async (filters: Partial<MapFilters>) =>
    filterMapItems(mapItems(await fetchCityContent(), now), { ...all, ...filters }, now).map(
      (item) => item.title,
    );

  it("solo entran cierres vigentes y publicaciones clasificadas como alerta", async () => {
    expect(await refs({})).toEqual([
      "Calle cerrada: Jr. Vigente",
      "Calle cerrada: Jr. Sin Punto",
      "Alerta ficticia",
      "Ventanilla ficticia",
      "Taller en curso",
      "Feria próxima",
      "Mirador ficticio",
    ]);
  });

  it("otra publicación solo entra con su punto comprobado", async () => {
    const located = { latitude: -9.93, longitude: -76.24 };
    const original = rows["publications"] ?? [];
    rows["publications"] = [
      { ...publication("sin", "Aviso sin comprobar", "agua"), ...located },
      {
        ...publication("con", "Aviso comprobado", "agua"),
        ...located,
        location_verified_on: "2026-12-20",
        verified_on: "2026-12-20",
      },
    ];
    try {
      const items = await fetchCityContent();
      expect(items.find(({ ref }) => ref === "sin")?.point).toBeNull();
      expect(items.find(({ ref }) => ref === "con")?.facts).toContainEqual({
        label: "Verificado",
        value: "20 dic 2026",
      });
      expect(await refs({ kinds: new Set(["notice"]) })).toEqual(["Aviso comprobado"]);
    } finally {
      rows["publications"] = original;
    }
  });

  it("combina tipo, distrito, categoría y estado activo", async () => {
    expect(await refs({ kinds: new Set(["event"]), activeOnly: true })).toEqual([
      "Taller en curso",
    ]);
    expect(await refs({ district: "Amarilis", category: "agua" })).toEqual(["Ventanilla ficticia"]);
    expect(await refs({ district: "Huánuco", category: "agua" })).toEqual([]);
    expect(await refs({ kinds: new Set() })).toEqual([]);
  });

  it("un cierre desaparece cuando vence con la página abierta", async () => {
    const items = await fetchCityContent();
    const closures = (at: number) => mapItems(items, at).filter((item) => item.type === "closure");
    expect(closures(now)).toHaveLength(2);
    expect(closures(now + 1.5 * HOUR).map((item) => item.title)).toContain(
      "Calle cerrada: Jr. Futuro",
    );
    expect(closures(now + 3 * HOUR)).toHaveLength(0);
  });

  it("usa el centro y la atribución pedidos", () => {
    expect(cityCenter).toEqual([-9.9167, -76.2333]);
    const url = { VITE_MAP_TILE_URL: "https://tile.openstreetmap.org/{z}/{x}/{y}.png" };
    expect(getMapConfig(url)?.attribution).toContain("OpenStreetMap contributors");
  });
});

describe("Página del mapa", () => {
  it("la ficha trae todos los datos, y Escape devuelve el foco al marcador", async () => {
    renderMap();
    const pin = await screen.findByRole("button", { name: "Lugar: Mirador ficticio" });
    fireEvent.click(pin);
    const card = await screen.findByRole("dialog", { name: "Mirador ficticio" });
    expect(card).toHaveFocus();
    for (const text of ["Lugar", "Huánuco", "Publicado", "20 dic 2026, 10:00"])
      expect(within(card).getByText(text)).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: /fuente.example.test/ })).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: /Ver detalle/ })).toHaveAttribute(
      "href",
      "/lugar/mirador",
    );
    fireEvent.keyDown(card, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(pin).toHaveFocus();
  });

  it("sin coordenadas: en la lista con su aviso, nunca en el mapa", async () => {
    renderMap();
    await screen.findByRole("button", { name: "Cierre de calle: Calle cerrada: Jr. Vigente" });
    const row = list()
      .getAllByRole("listitem")
      .find((item) => item.textContent?.includes("Sin Punto"));
    expect(row).toHaveTextContent("Sin ubicación en el mapa");
    expect(screen.queryByRole("button", { name: /Sin Punto/ })).not.toBeInTheDocument();
    expect(within(row!).getByRole("link")).toHaveAttribute(
      "href",
      "/cierre/00000000-0000-4000-8000-000000000002",
    );
  });

  it("ocultar un tipo lo quita del mapa y de la lista, y se puede deshacer", async () => {
    renderMap();
    await screen.findByRole("button", { name: "Evento: Feria próxima" });
    fireEvent.click(screen.getByRole("checkbox", { name: /Eventos/ }));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /^Evento:/ })).not.toBeInTheDocument(),
    );
    expect(titles()).not.toContain("Feria próxima");
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
    expect(await screen.findByRole("button", { name: "Evento: Feria próxima" })).toBeVisible();
  });

  it("combina categoría y distrito desde la pantalla", async () => {
    renderMap();
    await screen.findByRole("button", { name: "Servicio: Ventanilla ficticia" });
    fireEvent.change(screen.getByLabelText("Categoría"), { target: { value: "agua" } });
    expect(titles()).toEqual(["Ventanilla ficticia"]);
    fireEvent.change(screen.getByLabelText("Distrito del mapa"), { target: { value: "Huánuco" } });
    expect(await screen.findByText("Nada publicado con estos filtros")).toBeInTheDocument();
  });

  it("desde la lista se abre la misma ficha", async () => {
    renderMap();
    fireEvent.click(
      await screen.findByRole("button", { name: "Ver en el mapa: Mirador ficticio" }),
    );
    expect(await screen.findByRole("dialog", { name: "Mirador ficticio" })).toBeInTheDocument();
  });

  it("si falla el fondo del mapa lo explica, y los marcadores siguen ahí", async () => {
    const { container } = renderMap();
    await screen.findByRole("button", { name: "Lugar: Mirador ficticio" });
    const tile = await waitFor(() => {
      const image = container.querySelector(".leaflet-tile");
      expect(image).not.toBeNull();
      return image!;
    });
    fireEvent.error(tile);
    expect(await screen.findByText(/No se pudo cargar el fondo del mapa/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lugar: Mirador ficticio" })).toBeInTheDocument();
  });

  it("sin datos lo dice, y con un fallo no afirma que no haya nada", async () => {
    answer = () => Response.json([]);
    renderMap();
    expect(await screen.findByText("Todavía no hay nada publicado")).toBeInTheDocument();
    cleanup();
    answer = () => Response.json({ message: "x" }, { status: 500 });
    renderMap();
    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos cargar");
    expect(screen.queryByText("Todavía no hay nada publicado")).not.toBeInTheDocument();
  });
});
