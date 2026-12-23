// NC-COMERCIO-001, panel. Todos los datos son ficticios y solo existen en esta prueba.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AccessProvider } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";
import type { ContentType } from "@/lib/panel/content";
import type { Role } from "@/lib/panel/permissions";

const backend = {
  tables: {} as Record<string, unknown[]>,
  writes: [] as { table: string; how: string; values: Record<string, unknown> }[],
};
vi.mock("@/lib/supabase", () => ({
  getSupabase: () => ({
    rpc: async () => ({ data: [], error: null }),
    from: (table: string) => {
      const query: Record<string, unknown> = {};
      let single = false;
      let wrote = false;
      for (const method of ["select", "eq", "neq", "in", "order", "limit"])
        query[method] = () => query;
      for (const method of ["single", "maybeSingle"])
        query[method] = () => {
          single = true;
          return query;
        };
      for (const how of ["update", "insert", "upsert"])
        query[how] = (values: Record<string, unknown>) => {
          wrote = true;
          backend.writes.push({ table, how, values });
          return query;
        };
      query["then"] = (resolve: (value: unknown) => unknown) => {
        const rows = backend.tables[table] ?? [];
        const data = wrote ? (single ? { id: "n1" } : [{ id: "p1" }]) : single ? rows[0] : rows;
        return Promise.resolve({ data: data ?? null, error: null, status: 200 }).then(resolve);
      };
      return query;
    },
  }),
}));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: ReactNode }) => <a href="/panel">{children}</a>,
  useSearch: () => ({}),
}));

const common = {
  id: "p1",
  slug: "ficticio",
  verification: "unverified",
  is_demo: false,
  created_by: "u1",
  approved_by: null,
  published_at: null,
  updated_at: "2026-12-22T15:00:00Z",
};
const place = {
  ...common,
  name: "Negocio ficticio",
  place_type: "commerce",
  business_type: "talleres",
  business_mode: "local",
  summary: "Resumen ficticio de prueba",
  district_id: "d1",
  address: "Jirón Ficticio 1",
};
const promotion = {
  ...common,
  title: "Campaña ficticia",
  place_id: "p1",
  tier: "featured",
  label: "aliado",
  starts_on: "2026-12-01",
  ends_on: "2026-12-31",
};

beforeEach(() => {
  backend.writes = [];
  backend.tables = {
    provinces: [{ id: "v1", name: "Huánuco", districts: [{ id: "d1", name: "Huánuco" }] }],
    districts: [{ id: "d1", name: "Huánuco" }],
    places: [{ ...place, status: "draft" }],
  };
});
afterEach(cleanup);

function show(type: ContentType, id: string, roles: Role[], defaults?: Record<string, unknown>) {
  const onCreated = vi.fn();
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AccessProvider
        value={{ userId: "u2", email: "", displayName: "Persona", suspended: false, roles }}
      >
        <ContentEditorPage
          type={type}
          id={id}
          onCreated={onCreated}
          {...(defaults ? { defaults } : {})}
        />
      </AccessProvider>
    </QueryClientProvider>,
  );
  return onCreated;
}
const button = (name: string) => screen.findByRole("button", { name });

describe("negocios", () => {
  it("crea un borrador desde una solicitud y no lo da por comprobado", async () => {
    const created = show("businesses", "nuevo", ["editor"], {
      name: "Taller ficticio",
      business_type: "talleres",
      summary: "Resumen ficticio de prueba",
      district_id: "d1",
      address: "Jirón Ficticio 1",
      phone: "962 000 000",
    });
    fireEvent.click(await button("Crear borrador"));
    await waitFor(() => expect(created).toHaveBeenCalledWith("n1"));
    expect(backend.writes[0]).toMatchObject({
      table: "places",
      how: "insert",
      values: {
        place_type: "commerce",
        business_type: "talleres",
        business_mode: "local",
        verified_on: null,
        verified_via: null,
        location_verified_on: null,
      },
    });
  });

  it("el contacto solo aparece para quien puede leerlo, y se guarda aparte", async () => {
    show("businesses", "p1", ["editor"]);
    expect(await screen.findByText("Este negocio no tiene espacios pagados.")).toBeTruthy();
    expect(screen.queryByText("Contacto comercial")).toBeNull();
    cleanup();
    show("businesses", "p1", ["admin"]);
    fireEvent.click(await button("Ver o registrar contacto"));
    const form = (await button("Guardar contacto")).closest("form")!;
    fireEvent.change(within(form).getByLabelText(/Nombre/), { target: { value: "Persona" } });
    fireEvent.change(within(form).getByLabelText(/Teléfono/), { target: { value: "962 000 001" } });
    fireEvent.submit(form);
    await waitFor(() =>
      expect(backend.writes).toEqual([
        {
          table: "business_contacts",
          how: "upsert",
          values: { place_id: "p1", name: "Persona", phone: "962 000 001" },
        },
      ]),
    );
  });

  it("quien verifica aprueba y archiva", async () => {
    backend.tables["places"] = [{ ...place, status: "in_review" }];
    show("businesses", "p1", ["verifier"]);
    expect(await button("Aprobar")).toBeTruthy();
    fireEvent.click(await button("Archivar"));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Archivar" }));
    await waitFor(() =>
      expect(backend.writes[0]).toMatchObject({ table: "places", values: { status: "archived" } }),
    );
  });
});

describe("promociones", () => {
  it("se finaliza antes de tiempo y no se «cancela»", async () => {
    backend.tables["business_promotions"] = [{ ...promotion, status: "published" }];
    show("promotions", "p1", ["admin"]);
    const finish = await button("Finalizar ahora");
    expect(screen.queryByRole("button", { name: /Cancelar/ })).toBeNull();
    fireEvent.click(finish);
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Finalizar" }));
    await waitFor(() =>
      expect(backend.writes[0]).toMatchObject({
        table: "business_promotions",
        values: { status: "finished" },
      }),
    );
  });

  it("solo ofrece comercios", async () => {
    backend.tables["places"] = [
      { ...place, status: "published" },
      { ...place, id: "p2", name: "Hospital ficticio", place_type: "health", status: "published" },
    ];
    show("promotions", "nuevo", ["editor"], { place_id: "p1" });
    const select = (await screen.findByLabelText(/Negocio/)) as HTMLSelectElement;
    expect(select.value).toBe("p1");
    expect(within(select).queryByText("Hospital ficticio")).toBeNull();
  });
});
