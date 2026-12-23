// NC-NOTICIAS-001, panel. Todos los datos son ficticios y solo existen en esta prueba.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AccessProvider } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";
import { readContentForm, withDetails } from "@/lib/panel/content";
import { findDuplicates, reviewChecks } from "@/lib/panel/news";
import { allowedTransitions, canEditContent, type Role } from "@/lib/panel/permissions";
import { readMediaForm } from "@/lib/panel/tourism";

const backend = {
  tables: {} as Record<string, unknown>,
  updates: [] as { table: string; values: Record<string, unknown> }[],
};
vi.mock("@/lib/supabase", () => ({
  getSupabase: () => ({
    rpc: async () => ({ data: [], error: null }),
    from: (table: string) => {
      const query: Record<string, unknown> = {};
      let single = false;
      let updated = false;
      for (const method of ["select", "eq", "neq", "in", "order", "limit"]) {
        query[method] = () => query;
      }
      query["single"] = () => {
        single = true;
        return query;
      };
      query["update"] = (values: Record<string, unknown>) => {
        updated = true;
        backend.updates.push({ table, values });
        return query;
      };
      query["then"] = (resolve: (value: unknown) => unknown) => {
        const rows = (backend.tables[table] ?? []) as unknown[];
        const data = updated ? [{ id: "p1" }] : single ? rows[0] : rows;
        return Promise.resolve({ data, error: null }).then(resolve);
      };
      return query;
    },
  }),
}));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: ReactNode }) => <a href="/panel">{children}</a>,
}));

const row = {
  id: "p1",
  slug: "obra-ficticia",
  title: "Obra ficticia en marcha",
  summary: "Resumen ficticio suficiente",
  body: "Texto",
  category_id: "c1",
  kind: "editorial",
  origin: "manual",
  status: "in_review",
  verification: "verified",
  is_demo: true,
  created_by: "u1",
  approved_by: null,
  published_at: null,
  updated_at: "2026-12-20T15:00:00Z",
  source_url: "https://fuente.example.test/nota",
  review_note: null,
};

beforeEach(() => {
  backend.updates = [];
  backend.tables = {
    publications: [row],
    categories: [{ id: "c1", slug: "comercio", short_title: "Comercio", accepts_reports: true }],
  };
});
afterEach(cleanup);

function show(status: string, roles: Role[], extra: object = {}) {
  backend.tables["publications"] = [{ ...row, status, ...extra }];
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AccessProvider
        value={{ userId: "u2", email: "", displayName: "Persona", suspended: false, roles }}
      >
        <ContentEditorPage type="publications" id="p1" onCreated={() => {}} />
      </AccessProvider>
    </QueryClientProvider>,
  );
}
const button = (name: string) => screen.findByRole("button", { name });

describe("Permisos de Noticias", () => {
  it("quien edita no aprueba, no publica y no toca lo publicado", () => {
    expect(allowedTransitions(["editor"], "in_review", true, false, true)).toEqual(["draft"]);
    expect(allowedTransitions(["editor"], "published", true, false, true)).toEqual([]);
    expect(canEditContent(["editor"], "needs_update")).toBe(false);
    expect(canEditContent(["analyst"], "draft")).toBe(false);
  });

  it("solo las publicaciones quedan en actualización, y de ahí vuelven, se editan o se archivan", () => {
    expect(allowedTransitions(["verifier"], "published", false, false, true)).toEqual([
      "needs_update",
      "archived",
    ]);
    expect(allowedTransitions(["verifier"], "published", false, true)).not.toContain(
      "needs_update",
    );
    expect(allowedTransitions(["verifier"], "needs_update", false, false, true)).toEqual([
      "published",
      "draft",
      "archived",
    ]);
    expect(canEditContent(["verifier"], "needs_update")).toBe(true);
  });
});

describe("Posibles duplicadas", () => {
  const other = { id: "p2", status: "published", source_url: null as string | null };
  it("por el mismo enlace o por un título casi igual", () => {
    const find = (title: string, source_url: string | null = null) =>
      findDuplicates(row, [{ ...other, title, source_url }]).length;
    expect(find("Otro asunto distinto", row.source_url)).toBe(1);
    expect(find("OBRA FICTICIA EN MARCHA")).toBe(1);
    expect(find("Feria del libro ficticia")).toBe(0);
    expect(findDuplicates(row, [{ ...row }])).toEqual([]);
  });
});

describe("Revisión en el panel", () => {
  it("publicar exige las nueve comprobaciones y las guarda", async () => {
    show("approved", ["admin"]);
    fireEvent.click(await button("Publicar"));
    const dialog = await screen.findByRole("alertdialog");
    const boxes = within(dialog).getAllByRole("checkbox");
    expect(boxes).toHaveLength(9);
    for (const box of boxes) expect(box).toBeRequired();
    for (const box of boxes) fireEvent.click(box);
    fireEvent.click(within(dialog).getByRole("button", { name: "Publicar" }));
    await waitFor(() => expect(backend.updates).toHaveLength(1));
    expect(backend.updates[0]!.values).toEqual({
      status: "published",
      review_checks: Object.keys(reviewChecks),
    });
  });

  it("pedir cambios guarda una nota interna y devuelve a borrador", async () => {
    show("in_review", ["verifier"]);
    fireEvent.click(await button("Pedir cambios"));
    fireEvent.change(await screen.findByLabelText(/Qué hay que cambiar/), {
      target: { value: "Falta la fecha" },
    });
    fireEvent.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Pedir cambios" }),
    );
    await waitFor(() =>
      expect(backend.updates[0]?.values).toEqual({
        status: "draft",
        review_note: "Falta la fecha",
      }),
    );
  });

  it("quien edita ve los cambios pedidos y no puede rechazar", async () => {
    show("draft", ["editor"], { review_note: "Falta la fecha del hecho" });
    expect(await screen.findByText("Falta la fecha del hecho")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Rechazar" })).toBeNull();
    expect(screen.getByRole("button", { name: "Enviar a revisión" })).toBeEnabled();
  });

  it("la corrección pública solo aparece cuando ya se publicó, y no se borra al editar un borrador", async () => {
    show("published", ["admin"]);
    expect(await screen.findByLabelText(/Corrección pública/)).toBeInTheDocument();
    cleanup();
    show("draft", ["admin"]);
    await screen.findByLabelText(/^Título \*/);
    expect(screen.queryByLabelText(/Corrección pública/)).toBeNull();
    expect(readContentForm("publications", new FormData())).not.toHaveProperty("correction_note");
  });

  it("nombra las categorías como en Noticias", async () => {
    show("draft", ["admin"]);
    expect(await screen.findByRole("option", { name: "Economía (Comercio)" })).toBeInTheDocument();
  });
});

describe("Fotos autorizadas", () => {
  const form = (values: Record<string, string>) => {
    const data = new FormData();
    for (const [name, value] of Object.entries(values)) data.set(name, value);
    return data;
  };
  it("no pide licencia, origen ni descripción: los completa, y conserva los de la misma foto", () => {
    const own = "https://x.test/storage/v1/object/public/editorial-images/a.webp";
    expect(readMediaForm("image", form({ url: own, title: "Plaza de Armas" }))).toMatchObject({
      source_url: own,
      license: "uso autorizado",
      alt_text: "Plaza de Armas",
    });
    const current = {
      url: "https://otra.test/a.jpg",
      license: "CC BY-SA 4.0",
      license_url: "https://licencias.test/by-sa",
      source_url: "https://otra.test/ficha",
      alt_text: "Una plaza con árboles",
      is_official: true,
    };
    const { url, ...details } = current;
    expect(readMediaForm("image", form({ url, title: "Otro" }), current)).toMatchObject(details);
    // Si cambia la imagen, no hereda la licencia de la anterior.
    expect(readMediaForm("image", form({ url: own, title: "Otro" }), current)).toMatchObject({
      license: "uso autorizado",
      license_url: null,
      source_url: own,
      alt_text: "Foto de Otro",
    });
  });

  it("la imagen principal de un evento se describe sola", () => {
    const image = "https://fotos.test/a.jpg";
    const values = { title: "Feria ficticia", image_url: image, image_credit: "Junta" };
    expect(withDetails("events", values)).toMatchObject({ image_alt: "Feria ficticia" });
    const saved = { image_url: image, image_alt: "Puestos de feria" };
    expect(withDetails("events", values, saved)).toMatchObject({ image_alt: "Puestos de feria" });
    expect(withDetails("events", { ...values, image_url: null }, saved)).toMatchObject({
      image_alt: null,
    });
    expect(() => withDetails("events", { ...values, image_credit: null })).toThrow(/autor/);
  });
});
