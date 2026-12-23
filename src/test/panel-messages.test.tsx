import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  stripSearchParams,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MessagesPage } from "@/components/panel/messages-page";
import { messageFiltersSchema } from "@/lib/panel/messages";
import { canOpen, roleNames, type Role } from "@/lib/panel/permissions";

const stored = () => [
  {
    id: "m1",
    name: "Persona ficticia",
    email: "persona@correo.test",
    topic: "soporte",
    message: "La página de prueba no carga.",
    status: "new",
    created_at: "2026-12-22T15:00:00Z",
    updated_at: "2026-12-22T15:00:00Z",
  },
];
let rows = stored();

vi.mock("@/lib/supabase", () => ({
  getSupabase: () => ({
    from: () => {
      const wanted: Record<string, string> = {};
      let change: { status: string } | undefined;
      const query = {
        select: () => query,
        order: () => query,
        range: () => query,
        single: () => query,
        update: (values: { status: string }) => ((change = values), query),
        eq: (column: string, value: string) => ((wanted[column] = value), query),
        then: (resolve: (value: unknown) => unknown) => {
          const found = rows.filter((row) =>
            Object.entries(wanted).every(([key, value]) => row[key as keyof typeof row] === value),
          );
          if (!change)
            return Promise.resolve({ data: found, count: found.length, error: null }).then(resolve);
          if (!found.length)
            return Promise.resolve({ data: null, error: { message: "", code: "PGRST116" } }).then(
              resolve,
            );
          for (const row of found) row.status = change.status;
          return Promise.resolve({ data: { id: "m1" }, error: null }).then(resolve);
        },
      };
      return query;
    },
  }),
}));

function show(path = "/panel/mensajes") {
  const root = createRootRoute();
  const route = createRoute({
    getParentRoute: () => root,
    path: "/panel/mensajes",
    validateSearch: messageFiltersSchema,
    search: { middlewares: [stripSearchParams({ estado: "new" as const, pagina: 1 })] },
    component: function Page() {
      return <MessagesPage filters={route.useSearch()} onChange={() => {}} />;
    },
  });
  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  rows = stored();
});
afterEach(cleanup);

describe("Bandeja de mensajes", () => {
  it("solo la abren administración y moderación", () => {
    const allowed = (Object.keys(roleNames) as Role[]).filter((role) =>
      canOpen([role], "messages"),
    );
    expect(allowed).toEqual(["admin", "moderator"]);
  });

  it("muestra el mensaje y prepara la respuesta por correo", async () => {
    show();
    const card = within(await screen.findByRole("article", { name: "Soporte técnico" }));
    expect(card.getByText("La página de prueba no carga.")).toBeInTheDocument();
    expect(card.getByRole("link", { name: "Responder por correo" })).toHaveAttribute(
      "href",
      "mailto:persona@correo.test?subject=NexoCiudad%3A%20Soporte%20t%C3%A9cnico",
    );
    expect(screen.getByRole("link", { name: "Nuevos" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Atendidos" })).not.toHaveAttribute("aria-current");
  });

  it("al atenderlo pasa a Atendidos y puede volver", async () => {
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Marcar como atendido" }));
    expect(await screen.findByText("No hay mensajes por atender")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "Atendidos" }));
    const reopen = await screen.findByRole("button", { name: "Volver a nuevos" });
    expect(screen.getByRole("link", { name: "Atendidos" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Nuevos" })).not.toHaveAttribute("aria-current");
    fireEvent.click(reopen);
    await waitFor(() => expect(rows[0]?.status).toBe("new"));
  });

  it("si otra persona ya lo atendió, no lo pisa", async () => {
    show();
    const archive = await screen.findByRole("button", { name: "Archivar" });
    rows[0]!.status = "answered";
    fireEvent.click(archive);
    expect(await screen.findByText("No hay mensajes por atender")).toBeInTheDocument();
    expect(rows[0]!.status).toBe("answered");
  });
});
