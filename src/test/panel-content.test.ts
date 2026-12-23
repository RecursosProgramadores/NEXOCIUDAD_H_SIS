// Contenido del panel: qué se pide y qué se envía al leer, crear, editar, revisar y cambiar de
// estado. El servidor es ficticio: comprueba las peticiones, no los permisos de la base.
import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  changeStatus,
  contentDetailQuery,
  contentListQuery,
  contentTypes,
  copyEvent,
  createContent,
  recordHistoryQuery,
  revisionsQuery,
  saveContent,
  withDetails,
  type ContentDetail,
  type ContentType,
} from "@/lib/panel/content";
import { contentFiltersSchema } from "@/lib/panel/filters";

type Asked = { method: string; table: string; params: Record<string, string>; body: unknown };
let asked: Asked[] = [];
let reply: { status: number; body: unknown };

beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  asked = [];
  reply = { status: 200, body: [] };
  vi.stubGlobal("fetch", async (input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    asked.push({
      method: init.method ?? "GET",
      table: url.pathname.split("/").at(-1)!,
      params: Object.fromEntries(url.searchParams),
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    });
    return Response.json(reply.body, {
      status: reply.status,
      headers: { "content-range": "0-0/1" },
    });
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const types = Object.keys(contentTypes) as ContentType[];
const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const row: ContentDetail = {
  id: "fila-1",
  slug: "fila-ficticia",
  status: "draft",
  verification: "official",
  is_demo: false,
  created_by: "persona-1",
  approved_by: null,
  updated_at: "2026-12-20T10:00:00Z",
  published_at: null,
};
/** De qué tabla sale cada contenido y qué lo distingue de los demás que viven en ella. */
const homes: Record<ContentType, [table: string, only: Record<string, string>]> = {
  publications: [
    "publications",
    {
      incident_type: "is.null",
      power_type: "is.null",
      work_type: "is.null",
      alert_type: "is.null",
    },
  ],
  incidents: ["publications", { incident_type: "not.is.null" }],
  power: ["publications", { power_type: "not.is.null" }],
  works: ["publications", { work_type: "not.is.null" }],
  alerts: ["publications", { alert_type: "not.is.null" }],
  events: ["events", {}],
  campaigns: ["events", { event_type: "eq.salud" }],
  groups: ["cultural_groups", {}],
  services: [
    "services",
    { procedure_topic: "is.null", transport_type: "is.null", education_type: "is.null" },
  ],
  procedures: ["services", { procedure_topic: "not.is.null" }],
  transport: ["services", { transport_type: "not.is.null" }],
  opportunities: ["services", { education_type: "not.is.null" }],
  places: [
    "places",
    {
      topics: "eq.{}",
      place_type: "not.in.(health,institution,commerce,transport)",
      education_kind: "is.null",
    },
  ],
  facilities: ["places", { place_type: "eq.health" }],
  institutions: ["places", { place_type: "eq.institution" }],
  businesses: ["places", { place_type: "eq.commerce" }],
  terminals: ["places", { place_type: "eq.transport" }],
  schools: ["places", { education_kind: "not.is.null" }],
  // El catálogo de Turismo tiene su propio listado; aquí solo se edita la ficha.
  tourism: ["places", {}],
  promotions: ["business_promotions", {}],
};

describe("lectura", () => {
  it.each(types)("%s: el listado pide su tabla y solo lo suyo", async (type) => {
    const filters = contentFiltersSchema.parse({ estado: "in_review", q: "obra", pagina: 2 });
    await client().fetchQuery(contentListQuery(type, filters));
    const [table, only] = homes[type];
    expect(asked).toHaveLength(1);
    expect(asked[0]!.method).toBe("GET");
    expect(asked[0]!.table).toBe(table);
    const { select, order, offset, limit, ...where } = asked[0]!.params;
    expect(select).toContain(`title:${contentTypes[type].titleColumn}`);
    expect([order, offset, limit]).toEqual(["updated_at.desc", "20", "20"]);
    expect(where).toEqual({
      ...only,
      status: "eq.in_review",
      [contentTypes[type].titleColumn]: "ilike.%obra%",
    });
  });

  it("la ficha pide una sola fila, y el historial sale de la auditoría", async () => {
    reply.body = row;
    expect(await client().fetchQuery(contentDetailQuery("works", "fila-1"))).toEqual(row);
    reply.body = [];
    await client().fetchQuery(revisionsQuery("fila-1"));
    await client().fetchQuery(recordHistoryQuery("places", "fila-1"));
    expect(asked.map(({ table }) => table)).toEqual([
      "publications",
      "publication_revisions",
      "audit_logs",
    ]);
    expect(asked[0]!.params["id"]).toBe("eq.fila-1");
    expect(asked[2]!.params).toMatchObject({ entity: "eq.places", entity_id: "eq.fila-1" });
  });
});

describe("creación", () => {
  it.each(types)("%s: guarda a nombre de quien lo escribe y no elige su estado", async (type) => {
    reply.body = { id: "nuevo" };
    const { titleColumn } = contentTypes[type];
    const id = await createContent(type, "persona-1", { [titleColumn]: "Título Ficticio" });
    expect(id).toBe("nuevo");
    expect(asked[0]).toMatchObject({
      method: "POST",
      table: homes[type][0],
      body: { [titleColumn]: "Título Ficticio", created_by: "persona-1" },
    });
    const body = asked[0]!.body as Record<string, unknown>;
    expect(body["slug"]).toMatch(/^titulo-ficticio-[0-9a-f]{6}$/);
    // El borrador lo pone la base: nadie nace publicado.
    expect(Object.keys(body).sort()).toEqual(["created_by", "slug", titleColumn].sort());
  });

  it("copiar un evento conserva la duración y vuelve a quedar por confirmar", async () => {
    reply.body = { id: "copia" };
    const event = {
      ...row,
      status: "published" as const,
      title: "Feria ficticia",
      confirmation: "cancelled",
      change_note: "Se canceló",
      starts_at: "2026-12-20T15:00:00Z",
      ends_at: "2026-12-20T17:30:00Z",
    };
    await copyEvent(event, "persona-2", "2027-01-10T15:00:00.000Z");
    expect(asked[0]!.body).toMatchObject({
      title: "Feria ficticia",
      created_by: "persona-2",
      confirmation: "pending_confirmation",
      ends_at: "2027-01-10T17:30:00.000Z",
    });
    expect(asked[0]!.body).not.toHaveProperty("status");
    expect(asked[0]!.body).not.toHaveProperty("change_note");
  });
});

describe("edición, revisión y estados", () => {
  it("guarda solo si nadie cambió la fila mientras tanto", async () => {
    reply.body = [{ id: "fila-1" }];
    await saveContent("alerts", row, { title: "Otro título" });
    expect(asked[0]).toEqual({
      method: "PATCH",
      table: "publications",
      params: { id: "eq.fila-1", updated_at: "eq.2026-12-20T10:00:00Z", select: "id" },
      body: { title: "Otro título" },
    });
    reply.body = [];
    await expect(saveContent("alerts", row, { title: "Tarde" })).rejects.toMatchObject({
      kind: "missing",
    });
  });

  it.each(["in_review", "approved", "published", "needs_update", "archived"] as const)(
    "pasar a %s cambia el estado y nada más",
    async (status) => {
      reply.body = [{ id: "fila-1" }];
      await changeStatus("works", row, status);
      expect(asked[0]!.body).toEqual({ status });
      await changeStatus("works", row, status, { review_note: "Revisado" });
      expect(asked[1]!.body).toEqual({ status, review_note: "Revisado" });
    },
  );

  it("si la base lo niega, se explica como falta de permiso", async () => {
    reply = { status: 403, body: { code: "42501", message: "permission denied" } };
    await expect(changeStatus("works", row, "published")).rejects.toMatchObject({
      name: "PanelError",
      kind: "permission",
    });
  });

  it("lo que no necesita completarse se guarda tal cual", () => {
    const values = { title: "Título ficticio" };
    for (const type of ["publications", "services", "places", "tourism"] as const)
      expect(withDetails(type, values)).toBe(values);
  });
});
