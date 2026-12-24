import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AccessProvider } from "@/components/panel/access";
import { SettingsPage } from "@/components/panel/settings-page";
import { ThemeToggle } from "@/components/panel/theme";
import { UsersPage } from "@/components/panel/users-page";
import { panelModules, roleNames, type Role } from "@/lib/panel/permissions";
import { initials, roleAbout } from "@/lib/panel/roles";
import { accountsConsoleUrl } from "@/lib/panel/settings";
import { applyPreferences, bootScript, setPanelTheme } from "@/lib/preferences";

type Row = Record<string, unknown>;
type Write = { table: string; kind: string; values?: Row; where: Row };
let tables: Record<string, Row[]> = {};
let writes: Write[] = [];
let refuse = false;

vi.mock("@/lib/supabase", () => ({
  getSupabase: () => ({
    from: (table: string) => {
      const write: Write = { table, kind: "", where: {} };
      const start = (kind: string) => (values?: Row) => {
        write.kind = kind;
        if (values) write.values = values;
        return query;
      };
      const query = {
        select: () => query,
        order: () => query,
        single: () => query,
        eq: (column: string, value: unknown) => ((write.where[column] = value), query),
        insert: start("insert"),
        update: start("update"),
        delete: start("delete"),
        then: (resolve: (value: unknown) => unknown) => {
          if (!write.kind)
            return Promise.resolve({ data: tables[table] ?? [], error: null }).then(resolve);
          if (refuse)
            return Promise.resolve({
              data: null,
              error: { message: "permission denied", code: "42501" },
              status: 403,
            }).then(resolve);
          writes.push(write);
          if (write.kind === "update")
            tables[table] = tables[table]!.map((row) =>
              row["id"] === write.where["id"] ? { ...row, ...write.values } : row,
            );
          return Promise.resolve({ data: {}, error: null }).then(resolve);
        },
      };
      return query;
    },
  }),
}));

const show = (page: React.ReactNode) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AccessProvider
        value={{
          userId: "aaaa1111-1",
          email: "",
          displayName: "Ficticia Uno",
          suspended: false,
          roles: ["admin"],
        }}
      >
        <main id="contenido" tabIndex={-1}>
          {page}
        </main>
      </AccessProvider>
    </QueryClientProvider>,
  );

const account = (id: string, display_name: string, status = "active") => ({
  id,
  display_name,
  status,
  created_at: "2026-12-20T12:00:00Z",
});
const category = (id: string, title: string, accepts_reports: boolean, more: Row = {}) => ({
  id,
  title,
  icon: "route",
  group_name: "Ciudad",
  is_active: true,
  accepts_reports,
  report_priority: 2,
  ...more,
});

let systemDark = false;
beforeEach(() => {
  writes = [];
  refuse = false;
  systemDark = false;
  tables = {
    profiles: [
      account("aaaa1111-1", "Ficticia Uno"),
      account("bbbb2222-2", "Ángel Ficticio"),
      account("cccc3333-3", "Ficticia Tres", "suspended"),
    ],
    user_roles: [
      { user_id: "aaaa1111-1", role_code: "admin" },
      { user_id: "bbbb2222-2", role_code: "moderator" },
    ],
    categories: [category("c1", "Tránsito", true), category("c2", "Noticias", false)],
  };
  localStorage.clear();
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: systemDark && query.includes("dark"),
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
});
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  delete document.documentElement.dataset["theme"];
  vi.unstubAllGlobals();
});

describe("Usuarios y roles", () => {
  const manage = async (name: RegExp) =>
    fireEvent.click(await screen.findByRole("button", { name }));
  const people = () =>
    [...document.querySelectorAll(".nc-team h3")].map((title) => title.firstChild?.textContent);

  it("filtra por estado y busca sin tildes, con los totales reales", async () => {
    show(<UsersPage />);
    await screen.findByRole("button", { name: "Todas 3" });
    fireEvent.click(screen.getByRole("button", { name: "Suspendidas 1" }));
    expect(people()).toEqual(["Ficticia Tres"]);
    fireEvent.click(screen.getByRole("button", { name: "Todas 3" }));
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "angel" } });
    expect(people()).toEqual(["Ángel Ficticio"]);
    fireEvent.change(search, { target: { value: "zzz" } });
    expect(screen.getByText("Ninguna cuenta coincide")).toBeInTheDocument();
  });

  it("da un rol solo después de confirmar", async () => {
    show(<UsersPage />);
    await manage(/Gestionar a Ángel/);
    const role = await screen.findByRole("switch", { name: /^Editor/ });
    expect(role).toHaveAttribute("aria-checked", "false");
    fireEvent.click(role);
    expect(writes).toEqual([]);
    fireEvent.click(await screen.findByRole("button", { name: "Dar rol" }));
    await waitFor(() =>
      expect(writes).toEqual([
        expect.objectContaining({
          table: "user_roles",
          kind: "insert",
          values: { user_id: "bbbb2222-2", role_code: "editor", granted_by: "aaaa1111-1" },
        }),
      ]),
    );
  });

  it("cancelar no cambia nada y retirar apunta a esa cuenta y ese rol", async () => {
    show(<UsersPage />);
    await manage(/Gestionar a Ángel/);
    fireEvent.click(await screen.findByRole("switch", { name: /^Moderador/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    expect(writes).toEqual([]);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("switch", { name: /^Moderador/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Retirar rol" }));
    await waitFor(() =>
      expect(writes[0]).toMatchObject({
        kind: "delete",
        where: { user_id: "bbbb2222-2", role_code: "moderator" },
      }),
    );
  });

  it("nadie se quita su propio rol de administrador ni se suspende", async () => {
    show(<UsersPage />);
    await manage(/Gestionar a Ficticia Uno/);
    expect(await screen.findByRole("switch", { name: /^Administrador/ })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Suspender cuenta" })).not.toBeInTheDocument();
    expect(screen.getByText("No puedes suspender tu propia cuenta.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar ficha" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("si la base lo rechaza, lo dice y la confirmación sigue abierta", async () => {
    refuse = true;
    show(<UsersPage />);
    await manage(/Gestionar a Ángel/);
    fireEvent.click(await screen.findByRole("button", { name: "Suspender cuenta" }));
    fireEvent.click(await screen.findByRole("button", { name: "Suspender" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it("cambia el nombre desde la ficha", async () => {
    show(<UsersPage />);
    await manage(/Gestionar a Ángel/);
    const field = await screen.findByLabelText("Nombre visible");
    fireEvent.change(field, { target: { value: "  Otro Nombre  " } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar nombre" }));
    await waitFor(() =>
      expect(writes[0]).toMatchObject({
        values: { display_name: "Otro Nombre" },
        where: { id: "bbbb2222-2" },
      }),
    );
  });

  it("los módulos de cada rol salen de los permisos reales", async () => {
    show(<UsersPage />);
    await screen.findByRole("heading", { name: "Qué puede hacer cada rol" });
    const inside = ["reports", "contacts", "photos"];
    for (const role of Object.keys(roleNames) as Role[]) {
      const total = Object.entries(panelModules).filter(
        ([id, roles]) => !inside.includes(id) && (roles as readonly Role[]).includes(role),
      ).length;
      const card = screen.getByText(roleAbout[role].does).closest("li") as HTMLElement;
      expect(within(card).getByText(`Ver sus ${total} módulos`)).toBeInTheDocument();
    }
  });

  it("el enlace de alta apunta al proyecto y nunca a otra dirección", () => {
    expect(accountsConsoleUrl("https://abc123.supabase.co")).toBe(
      "https://supabase.com/dashboard/project/abc123/auth/users",
    );
    for (const url of [undefined, "", "https://otro.example", "https://a.supabase.co.otro.example"])
      expect(accountsConsoleUrl(url)).toBe("https://supabase.com/dashboard/projects");
    expect(initials("ana maría pérez")).toBe("AM");
    expect(initials("  ")).toBe("?");
  });
});

describe("Configuración", () => {
  it("activa una categoría y enseña entonces su prioridad", async () => {
    show(<SettingsPage />);
    const news = await screen.findByRole("switch", { name: /Noticias/ });
    expect(screen.getByText(/1 de 2 categorías reciben/)).toBeInTheDocument();
    expect(screen.getAllByRole("group", { name: /^Prioridad/ })).toHaveLength(1);
    fireEvent.click(news);
    await waitFor(() =>
      expect(writes[0]).toMatchObject({ values: { accepts_reports: true }, where: { id: "c2" } }),
    );
    expect(await screen.findAllByRole("group", { name: /^Prioridad/ })).toHaveLength(2);
  });

  it("cambia la prioridad", async () => {
    show(<SettingsPage />);
    const group = await screen.findByRole("group", { name: "Prioridad de Tránsito" });
    expect(within(group).getByRole("radio", { name: "Media" })).toBeChecked();
    fireEvent.click(within(group).getByRole("radio", { name: "Alta" }));
    await waitFor(() =>
      expect(writes[0]).toMatchObject({ values: { report_priority: 1 }, where: { id: "c1" } }),
    );
  });

  it("si la base lo rechaza, el control vuelve a su sitio y se explica", async () => {
    refuse = true;
    show(<SettingsPage />);
    const control = await screen.findByRole("switch", { name: /Tránsito/ });
    fireEvent.click(control);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    await waitFor(() => expect(control).toHaveAttribute("aria-checked", "true"));
  });
});

describe("Modo claro y oscuro", () => {
  const theme = () => document.documentElement.dataset["theme"];

  it("empieza claro, cambia con el botón y se recuerda", () => {
    window.history.replaceState(null, "", "/panel/usuarios");
    applyPreferences();
    expect(theme()).toBe("claro");
    show(<ThemeToggle />);
    const toggle = screen.getByRole("switch", { name: "Modo oscuro" });
    fireEvent.click(toggle);
    expect(theme()).toBe("oscuro");
    expect(toggle).toHaveAttribute("aria-checked", "true");
    delete document.documentElement.dataset["theme"];
    new Function(bootScript)();
    expect(theme()).toBe("oscuro");
    fireEvent.click(toggle);
    expect(theme()).toBe("claro");
  });

  it("no llega nunca a la web pública", () => {
    setPanelTheme("oscuro");
    for (const path of ["/", "/noticias", "/panelfalso"]) {
      window.history.replaceState(null, "", path);
      applyPreferences();
      new Function(bootScript)();
      expect(theme(), path).toBeUndefined();
    }
  });

  it("«Según el equipo» sigue al sistema", async () => {
    window.history.replaceState(null, "", "/panel/configuracion");
    systemDark = true;
    show(<SettingsPage />);
    fireEvent.click(screen.getByRole("radio", { name: "Según el equipo" }));
    expect(theme()).toBe("oscuro");
    systemDark = false;
    applyPreferences();
    expect(theme()).toBe("claro");
    expect(screen.getByRole("radio", { name: "Según el equipo" })).toBeChecked();
  });
});
