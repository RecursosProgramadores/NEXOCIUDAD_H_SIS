import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  isNotFound,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HomePage } from "@/components/nexociudad/home-page";
import { AgendaPage } from "@/components/nexociudad/agenda-page";
import { CityProvider, DistrictPicker } from "@/components/nexociudad/shared";
import { toLimaDay } from "@/lib/calendar";
import {
  fetchCityContent,
  fetchCityItem,
  filterByCategory,
  filterByDistrict,
  searchItems,
} from "@/lib/city-content";
import { loadCatalogs } from "@/lib/city-catalogs";
import { loadCityItem } from "@/lib/city-detail";
import { getMapConfig } from "@/lib/map-config";
import { localCatalogs } from "@/lib/nexociudad-api";

const CLOSURE_ID = "00000000-0000-4000-8000-000000000001";
const base = {
  summary: "Resumen ficticio de prueba",
  verification: "verified",
  source_url: "https://fuente.example.test/nota",
  district: { name: "Amarilis" },
  updated_at: "2026-12-20T15:00:00Z",
  source: null,
};
const now = Date.now();
const iso = (offset: number) => new Date(now + offset).toISOString();
const rows: Record<string, unknown[]> = {
  citizen_reports: [],
  road_closures: [
    {
      id: CLOSURE_ID,
      street: "Jr. Ficticio",
      reason: "Obra ficticia",
      latitude: -9.93,
      longitude: -76.24,
      starts_at: "2026-12-20T15:00:00Z",
      expires_at: "2026-12-21T03:30:00Z",
      updated_at: "2026-12-20T15:00:00Z",
      origin: "citizen_report",
      district: { name: "Huánuco" },
      source: null,
    },
  ],
  publications: [
    {
      ...base,
      slug: "aviso",
      title: "Aviso ficticio",
      kind: "guide",
      published_at: "2026-12-20T03:00:00Z",
      expires_at: null,
      category: { slug: "alertas" },
      district: null,
    },
  ],
  services: [],
  events: [
    {
      ...base,
      slug: "feria",
      title: "Feria ficticia",
      starts_at: iso(0),
      ends_at: null,
      all_day: true,
      venue_name: "Plaza",
      organizer: null,
      category: { slug: "salud" },
      place: { name: "Plaza ficticia", address: null, latitude: -9.95, longitude: -76.24 },
    },
  ],
  places: [
    {
      slug: "mirador",
      name: "Mirador ficticio",
      description: "",
      place_type: "tourism",
      address: "Cerro ficticio s/n",
      latitude: -9.94,
      longitude: -76.25,
      verification: "official",
      source_url: "https://fuente.example.test/lugar",
      published_at: "2026-12-19T15:00:00Z",
      updated_at: "2026-12-19T15:00:00Z",
      district: { name: "Amarilis" },
      source: null,
    },
  ],
};
let answer: (table: string) => Response;
const urls: URL[] = [];

beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  urls.length = 0;
  answer = (table) => Response.json(rows[table]);
  vi.stubGlobal("fetch", async (input: string) => {
    const url = new URL(input);
    urls.push(url);
    return answer(url.pathname.split("/").at(-1) ?? "");
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function renderPage(page: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <CityProvider>{page}</CityProvider> }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
}

describe("Contenido público", () => {
  it("pide solo lo publicado y traduce fechas a hora de Perú", async () => {
    const items = await fetchCityContent();
    expect(urls.map((url) => url.searchParams.get("status")).sort()).toEqual([
      "eq.active",
      "eq.published",
      "eq.published",
      "eq.published",
      "in.(published,cancelled)",
      "in.(published,in_progress,resolved)",
    ]);
    expect(items.map((item) => item.type)).toEqual(["closure", "publication", "event", "place"]);
    expect(items[0]?.status).toBe("Previsto hasta el 20 dic 2026, 22:30");
    expect(items[1]?.dateLabel).toBe("19 dic 2026");
    expect(items[1]?.source.name).toBe("fuente.example.test");
  });

  it("filtra por distrito y categoría, y busca sin tildes", async () => {
    const items = await fetchCityContent();
    const { categories } = localCatalogs();
    const refs = (list: typeof items) => list.map((item) => item.ref);
    expect(refs(filterByDistrict(items, "Amarilis"))).toEqual(["aviso", "feria", "mirador"]);
    expect(refs(filterByCategory(items, "eventos"))).toEqual(["feria"]);
    expect(refs(filterByCategory(items, "salud"))).toEqual(["feria"]);
    expect(refs(searchItems(items, "TRANSITO", categories))).toEqual([CLOSURE_ID]);
    expect(searchItems(items, "  ", categories)).toEqual([]);
  });

  it("detalle: 404 si no existe, pero un fallo de la base no es un 404", async () => {
    answer = () => Response.json([]);
    const missing = await loadCityItem("event", "no-existe").catch((error: unknown) => error);
    expect(isNotFound(missing)).toBe(true);
    urls.length = 0;
    expect(await fetchCityItem("closure", "no-es-un-id")).toBeUndefined();
    expect(urls).toHaveLength(0);
    answer = () => Response.json({ message: "x" }, { status: 500 });
    const failure = await loadCityItem("event", "feria").catch((error: unknown) => error);
    expect(isNotFound(failure)).toBe(false);
    expect(failure).toBeInstanceOf(Error);
  });
});

describe("Páginas públicas", () => {
  it("la portada muestra el cierre vigente y enlaza a su página", async () => {
    renderPage(<HomePage />);
    const link = await screen.findByRole("link", { name: /Calle cerrada: Jr. Ficticio/ });
    expect(link).toHaveAttribute("href", `/cierre/${CLOSURE_ID}`);
  });

  it("si la base falla avisa, y no afirma que no hay cierres", async () => {
    answer = () => Response.json({ message: "x" }, { status: 500 });
    renderPage(<HomePage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos cargar");
    expect(screen.queryByText(/No hay cierres/)).not.toBeInTheDocument();
  });

  it("sin contenido lo dice con claridad", async () => {
    answer = () => Response.json([]);
    renderPage(<HomePage />);
    expect(await screen.findByText(/No hay cierres de calle ni alertas/)).toBeInTheDocument();
  });

  it("recuerda el distrito al volver a abrir la página", async () => {
    renderPage(<DistrictPicker />);
    fireEvent.change(await screen.findByLabelText("Distrito"), { target: { value: "Amarilis" } });
    cleanup();
    renderPage(<DistrictPicker />);
    expect(await screen.findByLabelText("Distrito")).toHaveValue("Amarilis");
  });

  it("un distrito guardado que ya no existe no filtra nada", async () => {
    window.localStorage.setItem("nexociudad:distrito", "Inexistente");
    renderPage(<DistrictPicker />);
    expect(await screen.findByLabelText("Distrito")).toHaveValue("Todos");
  });

  it.each(["Semana", "Mes"])("la agenda muestra el evento de hoy: %s", async (view) => {
    const { container } = renderPage(<AgendaPage />);
    await screen.findByRole("heading", { name: "Feria ficticia" });
    fireEvent.click(screen.getByRole("button", { name: view }));
    const day = container
      .querySelector(`.nc-agenda-grid time[datetime="${toLimaDay(now)}"]`)
      ?.closest(".nc-agenda-day");
    expect(day?.querySelectorAll(".nc-agenda-chip")).toHaveLength(1);
    expect(container.querySelectorAll(".nc-agenda-chip")).toHaveLength(1);
  });
});

describe("Catálogos y mapa", () => {
  it("usa los catálogos de la base y, si falla, la lista de la app", async () => {
    const client = () => new QueryClient();
    answer = (table) =>
      Response.json(table === "districts" ? [{ slug: "nuevo", name: "Distrito nuevo" }] : []);
    expect((await loadCatalogs(client())).districts).toEqual([
      { slug: "nuevo", name: "Distrito nuevo" },
    ]);
    answer = () => Response.json({ message: "x" }, { status: 500 });
    expect((await loadCatalogs(client())).categories).toHaveLength(16);
  });

  it("el fondo del mapa se configura y siempre exige atribución", () => {
    expect(getMapConfig({})?.attribution).toContain("OpenStreetMap");
    expect(getMapConfig({ VITE_MAP_TILE_URL: "off" })).toBeNull();
    const url = { VITE_MAP_TILE_URL: "https://mapa.example.test/{z}/{x}/{y}.png" };
    expect(() => getMapConfig(url)).toThrow("VITE_MAP_ATTRIBUTION");
    expect(getMapConfig({ ...url, VITE_MAP_ATTRIBUTION: "Ejemplo" })?.maxZoom).toBe(19);
  });
});
