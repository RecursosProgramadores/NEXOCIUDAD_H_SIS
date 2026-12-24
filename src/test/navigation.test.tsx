import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AppShell } from "@/components/nexociudad/app-shell";
import { CityProvider } from "@/components/nexociudad/shared";
import { cityContentQuery, type CityItem } from "@/lib/city-content";
import { jobsQuery, type Job } from "@/lib/jobs";
import { navGroups, navStatuses, NEW_FOR, visibleGroups } from "@/lib/navigation";
import { categories } from "@/lib/nexociudad-data";
import { applyPreferences, bootScript, setMenuCollapsed } from "@/lib/preferences";

const now = Date.now();
const item = (extra: Partial<CityItem>) =>
  ({
    type: "publication",
    ref: Math.random().toString(36),
    category: "noticias",
    title: "Prueba",
    district: null,
    until: null,
    date: new Date(now - 30 * 24 * 3_600_000).toISOString(),
    ...extra,
  }) as CityItem;
const road = (district: string | null, state: "interrumpida" | "normal" = "interrumpida") =>
  item({ category: "transito", district, traffic: { state } as CityItem["traffic"] } as never);
const alert = (until: string) =>
  item({ category: "alertas", until, alert: { state: "active" } as CityItem["alert"] } as never);
const later = new Date(now + 3_600_000).toISOString();
const before = new Date(now - 3_600_000).toISOString();

const status = (extra: Partial<Parameters<typeof navStatuses>[0]> = {}) =>
  navStatuses({ items: [], jobs: [], weather: undefined, seen: {}, now, ...extra });

function renderAt(path: string, items?: CityItem[], jobs: Job[] = []) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  if (items) {
    client.setQueryData(cityContentQuery.queryKey, items);
    client.setQueryData(jobsQuery.queryKey, jobs);
  }
  const root = createRootRoute({
    component: () => (
      <CityProvider>
        <AppShell>
          <Outlet />
        </AppShell>
      </CityProvider>
    ),
  });
  const page = (path: string) =>
    createRoute({ getParentRoute: () => root, path, component: () => <h1>Página {path}</h1> });
  const router = createRouter({
    routeTree: root.addChildren(
      ["/", "/explorar", "/mapa", "/agenda", "/buscar", "/reportar", "/categoria/$slug"].map(page),
    ),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  const view = render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
  return { ...view, router };
}
const menu = async () => within(await screen.findByRole("navigation", { name: /principal/ }));

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset["menu"];
});

describe("Estructura del menú", () => {
  it("lleva las 16 categorías una sola vez, y nada que no exista en la base", () => {
    const links = navGroups.flatMap(({ items }) => items);
    const slugs = links.flatMap((link) => ("slug" in link ? [link.slug] : []));
    expect(new Set(links.map(({ key }) => key)).size).toBe(links.length);
    expect([...slugs].sort()).toEqual(categories.map(({ slug }) => slug).sort());
    const few = visibleGroups(["agua"]);
    expect(few.map(({ label }) => label)).toEqual(["Descubre", "Servicios"]);
  });
});

describe("Contadores y etiquetas", () => {
  it("cuenta solo lo vigente y no muestra ceros", () => {
    const found = status({
      items: [road(null), road(null, "normal"), alert(later), alert(before)],
    });
    expect(found["transito"]).toEqual({ count: 1, text: "1 incidencia vigente" });
    expect(found["alertas"]).toEqual({ count: 1, text: "1 aviso vigente" });
    expect(found["electricidad"]).toBeUndefined();
    expect(found["agenda"]).toBeUndefined();
  });

  it("una actividad cancelada no cuenta como próxima", () => {
    const event = (confirmation: string) =>
      item({ type: "event", category: "eventos", agenda: { confirmation } } as never);
    expect(status({ items: [event("confirmed"), event("cancelled")] })["agenda"]).toEqual({
      count: 1,
      text: "1 actividad próxima",
    });
  });

  it("sin datos no inventa nada", () => {
    expect(status({ items: undefined, jobs: undefined })).toEqual({});
  });

  it("«Nuevo» dura tres días y se quita al abrir la sección", () => {
    const fresh = [item({ date: before })];
    expect(status({ items: fresh })["noticias"]).toMatchObject({ tag: "new" });
    expect(status({ items: fresh, seen: { noticias: now } })["noticias"]).toBeUndefined();
    const old = [item({ date: new Date(now - NEW_FOR - 1000).toISOString() })];
    expect(status({ items: old })["noticias"]).toBeUndefined();
  });

  it("«En vivo» solo con datos recién consultados, nunca con una copia guardada", () => {
    const weather = { fetchedAt: now - 60_000, fromCache: false };
    expect(status({ weather })["clima"]).toMatchObject({ tag: "live" });
    expect(status({ weather: { ...weather, fromCache: true } })["clima"]).toBeUndefined();
    expect(
      status({ weather: { ...weather, fetchedAt: now - 3_600_000 } })["clima"],
    ).toBeUndefined();
  });
});

describe("Menú en la página", () => {
  it("marca la ruta actual, abre su grupo y anuncia los contadores", async () => {
    renderAt("/categoria/electricidad", [road(null)]);
    const nav = await menu();
    const current = nav.getByRole("link", { name: "Electricidad" });
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current).toHaveClass("is-active");
    expect(nav.getByRole("button", { name: /^Servicios/ })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(
      await nav.findByRole("link", { name: /^Tránsito ?, 1 incidencia vigente$/ }),
    ).toBeVisible();
    expect(nav.getByRole("link", { name: "Inicio" })).not.toHaveAttribute("aria-current");
  });

  it("los contadores siguen al distrito elegido", async () => {
    window.localStorage.setItem("nexociudad:distrito", "Amarilis");
    renderAt("/", [road("Huánuco"), road("Amarilis"), road(null)]);
    const nav = await menu();
    expect(
      await nav.findByRole("link", { name: /^Tránsito ?, 2 incidencias vigentes$/ }),
    ).toBeTruthy();
  });

  it("los grupos se abren y se cierran", async () => {
    renderAt("/", []);
    const nav = await menu();
    const group = nav.getByRole("button", { name: "Cultura y ciudad" });
    expect(group).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(group);
    expect(group).toHaveAttribute("aria-expanded", "true");
  });

  it("si la consulta falla lo dice y permite reintentar", async () => {
    renderAt("/");
    const nav = await menu();
    expect(await nav.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(nav.queryByText(/vigente/)).toBeNull();
  });

  it("al navegar no se vuelve a crear: conserva los grupos abiertos y anuncia la página", async () => {
    const { container } = renderAt("/", []);
    const nav = await menu();
    const aside = container.querySelector("#nc-navegacion");
    fireEvent.click(nav.getByRole("button", { name: "Cultura y ciudad" }));
    document.title = "Turismo de prueba";
    fireEvent.click(nav.getByRole("link", { name: "Turismo" }));
    expect(await screen.findByRole("heading", { name: /categoria/ })).toBeInTheDocument();
    expect(container.querySelector("#nc-navegacion")).toBe(aside);
    expect(nav.getByRole("button", { name: "Cultura y ciudad" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await waitFor(() =>
      expect(screen.getAllByRole("status").map(({ textContent }) => textContent)).toContain(
        "Turismo de prueba",
      ),
    );
  });
});

describe("Menú contraído", () => {
  it("se recuerda en el navegador y conserva el nombre de cada enlace", async () => {
    renderAt("/", []);
    fireEvent.click(await screen.findByRole("button", { name: "Contraer menú" }));
    expect(document.documentElement.dataset["menu"]).toBe("contraido");
    expect(window.localStorage.getItem("nexociudad:menu")).toBe("contraido");
    expect(await screen.findByRole("button", { name: "Ampliar menú" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    const link = (await menu()).getByRole("link", { name: "Mapa" });
    fireEvent.focus(link);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Mapa");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("se aplica antes de pintar la página", () => {
    setMenuCollapsed(true);
    delete document.documentElement.dataset["menu"];
    new Function(bootScript)();
    expect(document.documentElement.dataset["menu"]).toBe("contraido");
    window.localStorage.clear();
    applyPreferences();
    expect(document.documentElement.dataset["menu"]).toBe("abierto");
  });
});

describe("Encabezado y teléfono", () => {
  it("Ctrl + K lleva al buscador", async () => {
    renderAt("/", []);
    const search = await screen.findByRole("searchbox", { name: "Buscar en NexoCiudad" });
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(search).toHaveFocus();
  });

  it("indica las alertas activas y el distrito", async () => {
    window.localStorage.setItem("nexociudad:distrito", "Pillco Marca");
    renderAt("/", [alert(later), alert(later)]);
    expect(await screen.findByRole("link", { name: "Alertas: 2 avisos vigentes" })).toHaveAttribute(
      "href",
      "/categoria/alertas",
    );
    expect(
      screen.getByRole("button", { name: /^Preferencias. Distrito: ?Pillco Marca$/ }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("la barra inferior lleva Inicio, Alertas, Mapa, Agenda y Reportar", async () => {
    renderAt("/", []);
    const bar = within(await screen.findByRole("navigation", { name: "Navegación móvil" }));
    expect(bar.getAllByRole("link").map(({ textContent }) => textContent)).toEqual([
      "Inicio",
      "Alertas",
      "Mapa",
      "Agenda",
      "Reportar",
    ]);
  });

  it("el foco da la vuelta dentro del menú y elegir una ruta lo cierra", async () => {
    const { container } = renderAt("/", []);
    const openButton = await screen.findByRole("button", { name: "Abrir navegación" });
    fireEvent.click(openButton);
    const dialog = screen.getByRole("dialog", { name: "Menú" });
    const first = within(dialog).getByRole("link", { name: "NexoCiudad, inicio" });
    first.focus();
    fireEvent.keyDown(first, { key: "Tab", shiftKey: true });
    expect(container.querySelector(".nc-side-foot")).toContainElement(
      document.activeElement as HTMLElement,
    );
    fireEvent.click(within(dialog).getByRole("link", { name: "Agenda" }));
    expect(openButton).toHaveAttribute("aria-expanded", "false");
    expect(await screen.findByRole("heading", { name: /agenda/ })).toBeInTheDocument();
  });
});
