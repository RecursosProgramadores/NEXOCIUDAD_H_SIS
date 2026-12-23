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
import { readdirSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AccessProvider, RequireModule } from "@/components/panel/access";
import { PanelShell } from "@/components/panel/panel-shell";
import { countReviews, todoTotal } from "@/lib/panel/nav-counts";
import { entryAt, findEntries, navFor, panelGroups } from "@/lib/panel/navigation";
import { panelModules, roleNames, type PanelModule, type Role } from "@/lib/panel/permissions";
import type { Access } from "@/lib/panel/session";

type Row = Record<string, unknown>;
let tables: Record<string, Row[]> = {};
let broken: string[] = [];
let asked: string[] = [];

vi.mock("@/lib/supabase", () => ({
  getSupabase: () => ({
    from: (table: string) => {
      asked.push(table);
      const wanted: Row = {};
      const query = {
        select: () => query,
        eq: (column: string, value: unknown) => ((wanted[column] = value), query),
        is: () => query,
        not: (column: string) => ((wanted[`${column}!`] = true), query),
        or: () => query,
        gt: () => query,
        limit: () => query,
        then: (resolve: (value: unknown) => unknown) => {
          const data = (tables[table] ?? []).filter((row) =>
            Object.entries(wanted).every(([key, value]) =>
              key.endsWith("!") ? row[key.slice(0, -1)] : row[key] === value,
            ),
          );
          return Promise.resolve(
            broken.includes(table)
              ? { data: null, count: null, error: { message: "Failed to fetch" }, status: 0 }
              : { data, count: data.length, error: null },
          ).then(resolve);
        },
      };
      return query;
    },
  }),
}));

let phone = false;
const allRoles = Object.keys(roleNames) as Role[];

const account = (roles: Role[], suspended = false): Access => ({
  userId: "u1",
  email: "persona@example.test",
  displayName: "Persona ficticia",
  suspended,
  roles,
});

async function show(access: Access, path = "/panel", signOut = vi.fn(async () => {})) {
  const root = createRootRoute({ component: Outlet });
  const page = createRoute({
    getParentRoute: () => root,
    path: "$",
    component: () => (
      <AccessProvider value={access}>
        <PanelShell access={access} offline={false} onSignOut={signOut}>
          <h1>Contenido</h1>
        </PanelShell>
      </AccessProvider>
    ),
  });
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
  await screen.findByRole("heading", { name: "Contenido" });
  return router;
}
const menu = () => screen.getByRole("navigation", { name: "Navegación del panel" });
const moduleLinks = () =>
  within(menu())
    .queryAllByRole("link", { hidden: true })
    .map((link) => link.querySelector(".nc-plabel")?.textContent);

beforeEach(() => {
  tables = {};
  broken = [];
  asked = [];
  phone = false;
  localStorage.clear();
  sessionStorage.clear();
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: phone && query === "(max-width: 680px)",
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollIntoView = () => {};
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Estructura y permisos", () => {
  it("no se pierde ningún módulo con página", () => {
    const listed = panelGroups.flatMap((group) => group.items.map(({ id }) => id));
    expect(new Set(listed).size).toBe(listed.length);
    // Estos permisos afinan una página, no son un módulo del menú.
    const inside: PanelModule[] = ["reports", "contacts", "photos"];
    const expected = Object.keys(panelModules).filter((id) => !inside.includes(id as PanelModule));
    expect([...listed].sort()).toEqual(expected.sort());
  });

  it("cada enlace usa el mismo permiso que comprueba su página", () => {
    const files = readdirSync("src/routes");
    for (const entry of panelGroups.flatMap((group) => group.items)) {
      const name = entry.to.slice(1).replaceAll("/", ".");
      const file = [`${name}.index.tsx`, `${name}.tsx`].find((other) => files.includes(other));
      expect(file, entry.to).toBeDefined();
      const source = readFileSync(`src/routes/${file}`, "utf8");
      expect(source, entry.to).toMatch(new RegExp(`module=.*"${entry.id}"`));
    }
  });

  it.each(allRoles)("%s ve en el menú justo lo que puede abrir", async (role) => {
    localStorage.setItem("nexociudad:panel-grupos", "operacion,contenido,ciudad,sistema");
    await show(account([role]));
    const allowed = panelGroups
      .flatMap((group) => group.items)
      .filter(({ id }) => (panelModules[id] as readonly Role[]).includes(role))
      .map(({ label }) => label);
    expect(moduleLinks()).toEqual(allowed);
  });

  it("una cuenta suspendida no ve módulos, buscador ni avisos", async () => {
    await show(account([], true));
    expect(moduleLinks()).toEqual([]);
    expect(screen.queryByRole("button", { name: "Buscar módulo" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /por atender/i })).not.toBeInTheDocument();
    expect(screen.getAllByText(/Cuenta suspendida/).length).toBeGreaterThan(0);
    expect(asked).toEqual([]);
  });

  it("por URL directa, un módulo ajeno sigue cerrado", () => {
    for (const module of ["users", "audit", "settings"] as const) {
      render(
        <AccessProvider value={account(["moderator"])}>
          <RequireModule module={module}>Dato reservado</RequireModule>
        </AccessProvider>,
      );
    }
    expect(screen.queryByText("Dato reservado")).not.toBeInTheDocument();
    expect(screen.getAllByRole("heading", { name: /no tienes acceso/i })).toHaveLength(3);
  });
});

describe("Ruta activa y búsqueda", () => {
  it("reconoce fichas, secciones y las dos vistas del historial", () => {
    const at = (path: string, search = {}) => entryAt(path, search)?.id;
    expect(at("/panel")).toBe("dashboard");
    expect(at("/panel/comunidad/123", { estado: "todos" })).toBe("community");
    expect(at("/panel/transito/terminales/")).toBe("traffic");
    expect(at("/panel/fuentes/captura")).toBe("sources");
    expect(at("/panel/auditoria", { vista: "decisiones" })).toBe("history");
    expect(at("/panel/auditoria", { vista: "registro", pagina: 2 })).toBe("audit");
    expect(at("/panel/perfil")).toBeUndefined();
  });

  it("marca un solo módulo, también dentro de una ficha", async () => {
    await show(account(["admin"]), "/panel/salud/centros/abc");
    const current = menu().querySelectorAll('[aria-current="page"]');
    expect([...current].map((link) => link.textContent)).toEqual(["Salud"]);
    const trail = screen.getByRole("navigation", { name: "Ruta de navegación" });
    expect(within(trail).getByRole("link", { name: "Salud" })).toHaveAttribute(
      "href",
      "/panel/salud",
    );
  });

  it("busca sin tildes y por palabras relacionadas, solo entre lo permitido", () => {
    const labels = (roles: Role[], text: string) =>
      findEntries(navFor(roles), text).map(({ label }) => label);
    expect(labels(["admin"], "transito")).toEqual(["Tránsito"]);
    expect(labels(["admin"], "negritos")).toEqual(["Eventos culturales"]);
    expect(labels(["admin"], "ROLES")).toEqual(["Usuarios y roles"]);
    expect(labels(["editor"], "roles")).toEqual([]);
  });

  it("Ctrl K abre el buscador y Enter lleva al módulo", async () => {
    const router = await show(account(["admin"]));
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    const input = await screen.findByRole("combobox");
    fireEvent.change(input, { target: { value: "electri" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(router.state.location.pathname).toBe("/panel/electricidad"));
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });
});

describe("Contraer, cerrar y recordar", () => {
  it("en escritorio la X contrae, se puede ampliar y se recuerda", async () => {
    await show(account(["admin"]));
    const side = () => document.querySelector(".nc-pside") as HTMLElement;
    const button = within(side()).getByRole("button", { name: "Contraer menú" });
    expect(button).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(button);
    expect(button).toHaveAccessibleName("Ampliar menú");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(document.querySelector(".nc-pframe")).toHaveAttribute("data-rail", "true");
    // Los iconos conservan su nombre para el lector de pantalla.
    expect(within(menu()).getByRole("link", { name: "Mensajes" })).toBeInTheDocument();

    cleanup();
    await show(account(["admin"]));
    const again = within(side()).getByRole("button", { name: "Ampliar menú" });
    fireEvent.click(again);
    expect(document.querySelector(".nc-pframe")).toHaveAttribute("data-rail", "false");
  });

  it("en el teléfono la X y Escape cierran y devuelven el foco", async () => {
    phone = true;
    await show(account(["admin"]));
    const opener = screen.getByRole("button", { name: "Abrir menú" });
    const side = document.querySelector(".nc-pside") as HTMLElement;
    fireEvent.click(opener);
    expect(side).toHaveClass("is-open");
    const close = screen.getByRole("button", { name: "Cerrar menú" });
    expect(close).toHaveFocus();
    expect(document.querySelector("main")).toHaveAttribute("inert");
    fireEvent.click(close);
    expect(side).not.toHaveClass("is-open");
    expect(opener).toHaveFocus();
    expect(localStorage.getItem("nexociudad:panel-menu")).toBeNull();

    fireEvent.click(opener);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(side).not.toHaveClass("is-open");
    fireEvent.click(opener);
    fireEvent.click(document.querySelector(".nc-pscrim") as Element);
    expect(side).not.toHaveClass("is-open");
  });

  it("recuerda los grupos abiertos y los favoritos", async () => {
    await show(account(["admin"]));
    const group = (name: RegExp) => within(menu()).getByRole("button", { name });
    expect(group(/^Contenido/)).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(group(/^Contenido/));
    fireEvent.click(screen.getByRole("button", { name: "Resumen: favorito" }));
    cleanup();
    await show(account(["admin"]), "/panel/mensajes");
    expect(group(/^Contenido/)).toHaveAttribute("aria-expanded", "true");
    const favorites = within(within(menu()).getByRole("list", { name: "Favoritos" }));
    expect(favorites.getAllByRole("link")).toHaveLength(1);
  });

  it("un favorito que el rol ya no permite desaparece", async () => {
    localStorage.setItem("nexociudad:panel-favoritos", "users");
    await show(account(["editor"]));
    expect(within(menu()).queryByText("Favoritos")).not.toBeInTheDocument();
  });

  it("cerrar sesión no se puede pulsar dos veces", async () => {
    let finish = () => {};
    const signOut = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    await show(account(["admin"]), "/panel", signOut);
    const [button] = screen.getAllByRole("button", { name: "Cerrar sesión" });
    fireEvent.click(button!);
    fireEvent.click(button!);
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(button).toBeDisabled();
    finish();
    await waitFor(() => expect(button).toBeEnabled());
  });
});

describe("Avisos", () => {
  const pending = (slug: string, more: Row = {}) => ({
    status: "pending",
    is_test: false,
    priority: 2,
    category: { slug },
    ...more,
  });

  it("cuenta lo real, no las pruebas, y no suma Seguridad dos veces", async () => {
    tables = {
      citizen_reports: [
        pending("seguridad"),
        pending("transito", { priority: 1 }),
        pending("transito", { is_test: true }),
      ],
      publications: [
        { status: "in_review", is_demo: false, incident_type: "huaico" },
        { status: "in_review", is_demo: true },
        { status: "published", is_demo: false, alert_type: "lluvia", alert_state: "active" },
      ],
    };
    await show(account(["admin"]));
    expect(
      await within(menu()).findByRole("link", {
        name: "Comunidad , 2 pendientes, 1 de prioridad alta",
      }),
    ).toBeInTheDocument();
    expect(within(menu()).getByRole("link", { name: "Seguridad , 1 pendiente" })).toBeVisible();
    fireEvent.click(await screen.findByRole("button", { name: "Por atender: 3" }));
    const list = within(await screen.findByRole("dialog", { name: "Por atender" }));
    expect(list.getByRole("link", { name: /Tránsito/ })).toHaveAttribute(
      "href",
      "/panel/transito?estado=in_review",
    );
    // Una alerta activa informa, pero no es una tarea.
    expect(list.queryByRole("link", { name: /Alertas/ })).not.toBeInTheDocument();
    expect(within(menu()).getByText(", 1 activa")).toBeInTheDocument();
  });

  it("sin datos no enseña ningún número", async () => {
    await show(account(["admin"]));
    await screen.findByRole("button", { name: "Nada por atender" });
    expect(document.querySelectorAll(".nc-pcount")).toHaveLength(0);
  });

  it("si una consulta falla lo dice, sin convertirla en cero", async () => {
    broken = ["citizen_reports"];
    tables = { contact_messages: [{ status: "new" }] };
    await show(account(["admin"]));
    expect(await screen.findByText(/No pudimos actualizar los avisos/)).toBeInTheDocument();
    expect(within(menu()).getByRole("link", { name: "Mensajes , 1 nuevo" })).toBeInTheDocument();
    broken = [];
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    await waitFor(() =>
      expect(screen.queryByText(/No pudimos actualizar los avisos/)).not.toBeInTheDocument(),
    );
  });

  it("solo pregunta por lo que el rol puede abrir", async () => {
    await show(account(["moderator"]));
    await waitFor(() => expect(asked).toContain("contact_messages"));
    expect(asked).not.toContain("publications");
    expect(asked).not.toContain("sources");
  });

  it("reparte lo que está en revisión como los listados", () => {
    const none = { incident_type: null, power_type: null, work_type: null, alert_type: null };
    const service = { procedure_topic: null, transport_type: null, education_type: null };
    const counts = countReviews({
      publications: [none, { ...none, work_type: "vial" }, { ...none, alert_type: "lluvia" }],
      events: [{ event_type: "salud" }, { event_type: "feria" }],
      groups: [{}],
      services: [service, { ...service, procedure_topic: "dni" }],
      places: [
        { place_type: "health", education_kind: null, topics: [] },
        { place_type: "commerce", education_kind: null, topics: [] },
        { place_type: "park", education_kind: null, topics: ["naturaleza"] },
        { place_type: "park", education_kind: null, topics: [] },
      ],
      promotions: [{}],
      jobs: [],
    });
    expect(counts).toMatchObject({
      publications: 1,
      works: 1,
      alerts: 1,
      power: 0,
      events: 2,
      health: 2,
      groups: 1,
      services: 1,
      procedures: 1,
      commerce: 2,
      tourism: 1,
      places: 1,
      jobs: 0,
    });
  });

  it("lo informativo no entra en el total", () => {
    expect(todoTotal(["closures"], { closures: [{ count: 4, text: "", tone: "info" }] })).toBe(0);
  });
});
