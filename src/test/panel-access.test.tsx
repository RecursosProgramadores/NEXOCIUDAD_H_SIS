import { QueryClient } from "@tanstack/react-query";
import { isRedirect } from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AccessProvider, RequireModule } from "@/components/panel/access";
import { DecisionDialog, decisionFrom } from "@/components/panel/decision-dialog";
import { PanelError } from "@/lib/panel/errors";
import type { Role } from "@/lib/panel/permissions";
import { fetchAccess, type Access } from "@/lib/panel/session";
import { Route as panelRoute } from "@/routes/panel";
import { Route as loginRoute } from "@/routes/panel_.acceso";

type Reply = { data: unknown; error: unknown; status?: number };
const backend = {
  session: { data: { session: null }, error: null } as Reply,
  profile: { data: null, error: null } as Reply,
  roles: { data: [], error: null } as Reply,
};

vi.mock("@/lib/supabase", () => ({
  getSupabase: () => ({
    auth: { getSession: async () => backend.session },
    from: (table: string) => {
      const reply = table === "profiles" ? backend.profile : backend.roles;
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: () => query,
        then: (resolve: (value: Reply) => unknown) => Promise.resolve(reply).then(resolve),
      };
      return query;
    },
  }),
}));

const user = { id: "u1", email: "persona@example.test" };

function signedIn(status: "active" | "suspended", roles: string[]) {
  backend.session = { data: { session: { user } }, error: null };
  backend.profile = { data: { display_name: "Persona", status }, error: null };
  backend.roles = { data: roles.map((role_code) => ({ role_code })), error: null };
}

beforeEach(() => {
  backend.session = { data: { session: null }, error: null };
});
afterEach(cleanup);

async function guard(route: typeof panelRoute | typeof loginRoute, extra: object) {
  const beforeLoad = route.options.beforeLoad as unknown as (context: object) => Promise<unknown>;
  const queryClient = new QueryClient();
  return beforeLoad({ context: { queryClient }, ...extra }).then(
    () => undefined,
    (thrown: unknown) => thrown,
  );
}

describe("Protección de rutas", () => {
  const location = { href: "/panel/reportes?estado=todos" };

  it("sin sesión, el panel manda al acceso y recuerda el destino", async () => {
    const thrown = await guard(panelRoute, { location });
    expect(isRedirect(thrown)).toBe(true);
    expect(thrown).toMatchObject({
      options: { to: "/panel/acceso", search: { volver: location.href } },
    });
  });

  it("con la sesión vencida en la base, también", async () => {
    signedIn("active", ["admin"]);
    backend.roles = {
      data: null,
      error: { message: "JWT expired", code: "PGRST303" },
      status: 401,
    };
    expect(isRedirect(await guard(panelRoute, { location }))).toBe(true);
  });

  it("sin red no expulsa: muestra el error", async () => {
    signedIn("active", ["admin"]);
    backend.roles = { data: null, error: { message: "Failed to fetch" }, status: 0 };
    await expect(fetchAccess()).rejects.toMatchObject({ kind: "network" });
  });

  it("con sesión válida entra, y el acceso devuelve al panel", async () => {
    signedIn("active", ["moderator"]);
    expect(await guard(panelRoute, { location })).toBeUndefined();
    const thrown = await guard(loginRoute, { search: { volver: "https://otro.example" } });
    expect(thrown).toMatchObject({ options: { href: "/panel" } });
  });

  it("una cuenta suspendida conserva la sesión pero no tiene roles", async () => {
    signedIn("suspended", ["admin"]);
    await expect(fetchAccess()).resolves.toMatchObject({ suspended: true, roles: [] });
  });

  it("ignora códigos de rol que no conoce", async () => {
    signedIn("active", ["editor", "superusuario"]);
    await expect(fetchAccess()).resolves.toMatchObject({ roles: ["editor"] });
  });
});

describe("Módulos por rol", () => {
  const access = (roles: Role[]): Access => ({
    userId: "u1",
    email: user.email,
    displayName: "Persona",
    suspended: false,
    roles,
  });
  const view = (roles: Role[]) => (
    <AccessProvider value={access(roles)}>
      <RequireModule module="reports">Bandeja privada</RequireModule>
    </AccessProvider>
  );

  it("al perder el rol, el módulo se cierra sin recargar", () => {
    const { rerender } = render(view(["moderator"]));
    expect(screen.getByText("Bandeja privada")).toBeInTheDocument();
    rerender(view(["analyst"]));
    expect(screen.queryByText("Bandeja privada")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /no tienes acceso/i })).toBeInTheDocument();
  });
});

describe("Confirmación de decisiones", () => {
  const copy = { title: "Rechazar reporte", description: "No se puede deshacer.", confirm: "Sí" };

  it("exige un motivo, envía lo escrito y se cierra al terminar", async () => {
    const onConfirm = vi.fn(async (_values: FormData) => {});
    const onClose = vi.fn();
    render(<DecisionDialog copy={copy} onClose={onClose} onConfirm={onConfirm} />);

    fireEvent.click(screen.getByRole("button", { name: "Sí" }));
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/motivo de la decisión/i), {
      target: { value: "Está duplicado" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sí" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const values = onConfirm.mock.calls[0]?.[0];
    expect(values && decisionFrom(values)).toEqual({
      reason: "Está duplicado",
      comment: "",
      evidence: "",
    });
  });

  it("si la base la rechaza, avisa y conserva lo escrito", async () => {
    const onClose = vi.fn();
    render(
      <DecisionDialog
        copy={copy}
        onClose={onClose}
        onConfirm={() => Promise.reject(new PanelError("missing", "Otra persona ya lo resolvió."))}
      />,
    );
    fireEvent.change(screen.getByLabelText(/motivo de la decisión/i), {
      target: { value: "Está duplicado" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sí" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Otra persona ya lo resolvió.");
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/motivo de la decisión/i)).toHaveValue("Está duplicado");
  });

  it("Escape la cierra sin decidir nada", () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(<DecisionDialog copy={copy} onClose={onClose} onConfirm={onConfirm} />);
    fireEvent.keyDown(screen.getByRole("alertdialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
