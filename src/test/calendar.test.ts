import { describe, expect, it } from "vitest";

import { formatCalendarDay, formatMonth, getCalendarDays, moveCalendar } from "@/lib/calendar";

describe("Calendario de la agenda", () => {
  it.each(["Día", "Semana", "Mes"] as const)("incluye el día del evento en la vista %s", (view) => {
    expect(getCalendarDays(view, "2026-11-12")).toContain("2026-11-12");
  });

  it("empieza la semana en lunes, también cuando el día es domingo", () => {
    const week = getCalendarDays("Semana", "2026-11-15");
    expect(week).toHaveLength(7);
    expect(week[0]).toBe("2026-11-09");
    expect(week[6]).toBe("2026-11-15");
  });

  it("alinea el día 1 con su día de la semana y respeta el largo del mes", () => {
    const november = getCalendarDays("Mes", "2026-11-12");
    expect(november.indexOf("2026-11-01")).toBe(6);
    expect(november.at(-1)).toBe("2026-11-30");
    expect(getCalendarDays("Mes", "2028-02-10").at(-1)).toBe("2028-02-29");
  });

  it("avanza y retrocede sin saltarse meses ni años", () => {
    expect(moveCalendar("Mes", "2027-01-31", 1)).toBe("2027-02-01");
    expect(moveCalendar("Mes", "2027-01-15", -1)).toBe("2026-12-01");
    expect(moveCalendar("Semana", "2026-12-28", 1)).toBe("2027-01-04");
    expect(moveCalendar("Día", "2026-12-01", -1)).toBe("2026-11-30");
  });

  it("escribe las fechas en español", () => {
    expect(formatMonth("2026-11-12")).toBe("Noviembre 2026");
    expect(formatCalendarDay("2026-11-12")).toBe("Jue 12");
  });
});
