// Qué se pide a la base en cada consulta pública. Un filtro de menos enseñaría un borrador.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fetchCityContent, fetchCityItem, fetchFacilities, fetchNews } from "@/lib/city-content";

const config = { url: "http://prueba.test", publishableKey: "clave-ficticia" };
let asked: { table: string; columns: string; filters: Record<string, string> }[] = [];

beforeEach(() => {
  asked = [];
  vi.stubGlobal("fetch", (input: string) => {
    const { pathname, searchParams } = new URL(input);
    const { select = "", ...filters } = Object.fromEntries(searchParams);
    asked.push({ table: pathname.split("/").at(-1)!, columns: select, filters });
    return Promise.resolve(Response.json([]));
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});
const filtersOf = (table: string) => asked.find((item) => item.table === table)?.filters;
const firstPhoto = {
  "media.status": "eq.approved",
  "media.order": "position,created_at",
  "media.kind": "eq.image",
  "media.limit": "1",
};

describe("consultas públicas", () => {
  it("el contenido general pide seis tablas, siempre con su estado público", async () => {
    await fetchCityContent(config);
    expect(asked.map(({ table }) => table).sort()).toEqual([
      "citizen_reports",
      "events",
      "places",
      "publications",
      "road_closures",
      "services",
    ]);
    expect(filtersOf("publications")).toEqual({
      status: "eq.published",
      order: "published_at.desc",
      limit: "200",
      ...firstPhoto,
    });
    expect(filtersOf("events")).toEqual({
      status: "in.(published,cancelled)",
      order: "starts_at.asc",
      limit: "200",
    });
    expect(filtersOf("services")).toEqual({
      status: "eq.published",
      order: "name.asc",
      limit: "200",
    });
    expect(filtersOf("places")).toEqual({
      status: "eq.published",
      order: "name.asc",
      limit: "1000",
      place_type: "neq.health",
      ...firstPhoto,
    });
    expect(filtersOf("road_closures")).toEqual({
      status: "eq.active",
      order: "starts_at.desc",
      limit: "200",
    });
    expect(filtersOf("citizen_reports")).toEqual({
      status: "in.(published,in_progress,resolved)",
      published_at: "not.is.null",
      order: "published_at.desc",
      limit: "200",
    });
  });

  it("de un reporte ciudadano solo pide lo que el equipo redactó para publicar", async () => {
    await fetchCityContent(config);
    const { columns } = asked.find(({ table }) => table === "citizen_reports")!;
    const own = columns
      .replace(/\w+:\w+\([^)]*\)/g, "")
      .split(",")
      .filter(Boolean);
    expect(own.filter((name) => !name.startsWith("public_")).sort()).toEqual([
      "kind",
      "published_at",
      "resolved_at",
      "status",
    ]);
  });

  it("Noticias deja fuera las incidencias, la luz, las obras y las alertas", async () => {
    await fetchNews(config);
    expect(asked).toHaveLength(1);
    expect(filtersOf("publications")).toEqual({
      status: "in.(published,needs_update)",
      kind: "in.(editorial,community)",
      incident_type: "is.null",
      power_type: "is.null",
      work_type: "is.null",
      alert_type: "is.null",
      order: "published_at.desc",
      limit: "1000",
      ...firstPhoto,
    });
  });

  it("Salud pide solo centros publicados", async () => {
    await fetchFacilities(config);
    expect(filtersOf("places")).toMatchObject({ status: "eq.published", place_type: "eq.health" });
  });

  it("una ficha pide una fila con su texto y todas sus fotos", async () => {
    expect(await fetchCityItem("publication", "una-noticia", config)).toBeUndefined();
    expect(filtersOf("publications")).toEqual({
      status: "in.(published,needs_update)",
      slug: "eq.una-noticia",
      order: "published_at.desc",
      limit: "1",
      "media.status": "eq.approved",
      "media.order": "position,created_at",
    });
    expect(asked[0]!.columns).toContain(",body,");
  });

  it("un cierre con una dirección mal escrita ni se consulta", async () => {
    expect(await fetchCityItem("closure", "no-es-un-codigo", config)).toBeUndefined();
    expect(asked).toEqual([]);
  });
});
