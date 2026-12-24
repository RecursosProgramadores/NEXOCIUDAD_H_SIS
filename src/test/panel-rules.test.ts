import { describe, expect, it } from "vitest";

import { fieldValue, makeSlug, readContentForm } from "@/lib/panel/content";
import { dashboardSchema } from "@/lib/panel/dashboard";
import { toPanelError } from "@/lib/panel/errors";
import { allowedTransitions, canEditContent, canOpen } from "@/lib/panel/permissions";
import { cleanSearch, reportFiltersSchema } from "@/lib/panel/reports";
import { safeReturnPath } from "@/lib/panel/session";

describe("Permisos del panel", () => {
  it("solo administración y moderación abren cierres, historial y contactos", () => {
    for (const module of ["closures", "history", "contacts"] as const) {
      expect(canOpen(["admin"], module)).toBe(true);
      expect(canOpen(["moderator"], module)).toBe(true);
      for (const role of ["editor", "verifier", "source_operator", "analyst"] as const) {
        expect(canOpen([role], module)).toBe(false);
      }
    }
    expect(canOpen(["moderator"], "settings")).toBe(false);
    expect(canOpen([], "dashboard")).toBe(false);
  });

  it("en Comunidad cada rol llega solo hasta donde le toca", () => {
    for (const role of ["admin", "moderator", "editor", "verifier"] as const) {
      expect(canOpen([role], "reports")).toBe(true);
    }
    // Análisis entra a ver los totales, no las participaciones.
    expect(canOpen(["analyst"], "community")).toBe(true);
    expect(canOpen(["analyst"], "reports")).toBe(false);
    expect(canOpen(["source_operator"], "community")).toBe(false);
    expect(canOpen(["editor"], "photos")).toBe(false);
    expect(canOpen(["verifier"], "photos")).toBe(true);
  });

  it("quien edita envía a revisión, pero no aprueba ni publica", () => {
    expect(allowedTransitions(["editor"], "draft", true)).toEqual(["in_review"]);
    expect(allowedTransitions(["editor"], "in_review", true)).toEqual(["draft"]);
    expect(allowedTransitions(["editor"], "approved", true)).toEqual([]);
  });

  it("nadie aprueba lo que escribió, salvo administración", () => {
    expect(allowedTransitions(["editor", "verifier"], "in_review", true)).not.toContain("approved");
    expect(allowedTransitions(["verifier"], "in_review", false)).toContain("approved");
    expect(allowedTransitions(["admin"], "in_review", true)).toContain("approved");
  });

  it("lo aprobado no se edita sin devolverlo antes a borrador", () => {
    expect(canEditContent(["admin"], "approved")).toBe(false);
    expect(canEditContent(["editor"], "published")).toBe(false);
    expect(canEditContent(["analyst"], "draft")).toBe(false);
  });
});

describe("Entradas del panel", () => {
  it.each([
    ["/panel/reportes?estado=todos", "/panel/reportes?estado=todos"],
    ["https://otro.example/panel", "/panel"],
    ["//otro.example", "/panel"],
    ["/panel\\@otro.example", "/panel"],
    ["/panelfalso", "/panel"],
    [undefined, "/panel"],
  ])("el acceso solo vuelve a rutas del panel: %s", (path, expected) => {
    expect(safeReturnPath(path)).toBe(expected);
  });

  it("la búsqueda no puede alterar el filtro de la API", () => {
    expect(cleanSearch('Jr. Ñandú 12"),status.eq.(x%_*')).toBe("Jr. Ñandú 12 status.eq. x");
  });

  it("los filtros inválidos vuelven a su valor inicial", () => {
    expect(
      reportFiltersSchema.parse({ estado: "x", distrito: "1", pagina: -3, desde: "ayer" }),
    ).toMatchObject({ estado: "pending", orden: "prioridad", pagina: 1 });
  });

  it("el dashboard acepta las secciones que faltan por rol y rechaza cifras rotas", () => {
    const base = { generated_at: "", since: "", days: 7, activity: [] };
    expect(dashboardSchema.parse(base).reports).toBeUndefined();
    expect(() => dashboardSchema.parse({ ...base, closures: { active: "3" } })).toThrow();
  });
});

describe("Formulario de contenido", () => {
  it("convierte horas de Perú, listas y campos vacíos", () => {
    const form = new FormData();
    form.set("title", "  Feria  ");
    form.set("starts_at", "2026-03-01T20:00");
    form.set("ends_at", "");
    form.set("description", "");
    const event = readContentForm("events", form);
    expect(event).toMatchObject({
      title: "Feria",
      ends_at: null,
      description: "",
      is_demo: false,
      source_id: null,
    });
    expect(new Date(String(event["starts_at"])).toISOString()).toBe("2026-03-02T01:00:00.000Z");

    const service = new FormData();
    service.set("requirements", "DNI\n\n Recibo \n");
    expect(readContentForm("services", service)["requirements"]).toEqual(["DNI", "Recibo"]);
  });

  it("muestra en hora de Perú la fecha guardada", () => {
    const row = { starts_at: "2026-03-02T01:00:00+00:00" } as never;
    const field = { name: "starts_at", label: "", kind: "datetime" } as const;
    expect(fieldValue(field, row)).toBe("2026-03-01T20:00");
  });

  it("el enlace no tiene tildes ni guiones sobrantes", () => {
    expect(makeSlug("¡Fiesta en Ñauza, Huánuco!")).toMatch(/^fiesta-en-nauza-huanuco-[a-f0-9]{6}$/);
    expect(makeSlug("¿?")).toMatch(/^[a-f0-9]{6}$/);
  });
});

describe("Errores de Supabase", () => {
  it.each([
    [{ message: "JWT expired", code: "PGRST303", status: 401 }, "auth"],
    [{ message: "permission denied for table x", code: "42501", status: 403 }, "permission"],
    [{ message: "0 rows", code: "PGRST116", status: 406 }, "missing"],
    [{ message: "TypeError: Failed to fetch" }, "network"],
    [{ message: "detalle interno", code: "XX000", status: 500 }, "other"],
  ])("%o", (failure, kind) => {
    const error = toPanelError(failure);
    expect(error.kind).toBe(kind);
    expect(error.message).not.toMatch(/JWT|table|rows|fetch|interno/);
  });
});
