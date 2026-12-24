import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { toIcs } from "@/lib/agenda";
import { formatMoment } from "@/lib/calendar";
import type { BusinessInfo, CityItem, Promotion } from "@/lib/city-item";
import { activePromotion } from "@/lib/commerce";
import { toMoment } from "@/lib/community";
import { closingPhrase, jobValidity } from "@/lib/jobs";
import {
  fromLima,
  fromLimaInput,
  limaDayEnd,
  limaDayStart,
  limaToday,
  toLimaDay,
  toLimaInput,
  toLimaIso,
  toLimaTime,
} from "@/lib/lima-time";
import { NEGRITOS_CAST_UNTIL } from "@/lib/negritos-cast";
import { toOccurredAt } from "@/lib/nexociudad-api";
import { isCurrent } from "@/lib/validity";

// En Perú, el 23 de diciembre empieza a las 05:00 UTC.
const MIDNIGHT = Date.parse("2026-12-23T05:00:00Z");

describe("medianoche en Perú", () => {
  it.each([
    ["2026-12-23T04:59:59.999Z", "2026-12-22", "23:59"],
    ["2026-12-23T05:00:00.000Z", "2026-12-23", "00:00"],
    // Ya es otro día, mes y año en Londres, pero todavía no en Huánuco.
    ["2027-01-01T04:59:00Z", "2026-12-31", "23:59"],
    ["2027-01-01T05:00:00Z", "2027-01-01", "00:00"],
    ["2028-03-01T04:30:00Z", "2028-02-29", "23:30"],
  ])("%s es el %s a las %s", (moment, day, time) => {
    expect(toLimaDay(moment)).toBe(day);
    expect(toLimaDay(Date.parse(moment))).toBe(day);
    expect(toLimaTime(moment)).toBe(time);
    expect(toLimaInput(moment)).toBe(`${day}T${time}`);
    expect(toLimaIso(moment).slice(0, 16)).toBe(`${day}T${time}`);
    expect(limaToday(Date.parse(moment))).toBe(day);
  });

  it("entiende el desfase que ya trae la fecha", () => {
    expect(toLimaIso("2026-12-22T18:30:00-05:00")).toBe("2026-12-22T18:30:00-05:00");
    expect(toLimaIso("2026-12-23T00:30:00+01:00")).toBe("2026-12-22T18:30:00-05:00");
    expect(formatMoment("2026-12-23T04:59:00Z")).toBe("22 dic 2026, 23:59");
  });

  it("un día va de su primer a su último instante", () => {
    expect(Date.parse(limaDayStart("2026-12-23"))).toBe(MIDNIGHT);
    expect(Date.parse(limaDayEnd("2026-12-22"))).toBe(MIDNIGHT - 1);
  });

  it("ida y vuelta dan el mismo momento", () => {
    expect(fromLima("2026-12-23").getTime()).toBe(MIDNIGHT);
    expect(fromLima("2026-12-22", "23:59", "59").getTime()).toBe(MIDNIGHT - 1000);
    expect(fromLimaInput(toLimaInput(MIDNIGHT))).toBe("2026-12-23T05:00:00.000Z");
  });

  it("todo el año tiene el mismo desfase", () => {
    for (let month = 1; month <= 12; month++) {
      const day = `2026-${String(month).padStart(2, "0")}-15`;
      expect(fromLima(day, "12:00").toISOString()).toBe(`${day}T17:00:00.000Z`);
    }
  });
});

describe("vigencia al cambiar el día", () => {
  const item = (until: string | null, type: CityItem["type"] = "publication") =>
    ({ type, date: "2026-12-22T12:00:00Z", until }) as CityItem;

  it("vence en el instante exacto, ni antes ni después", () => {
    const until = limaDayEnd("2026-12-22");
    expect(isCurrent(item(until), MIDNIGHT - 2)).toBe(true);
    expect(isCurrent(item(until), MIDNIGHT - 1)).toBe(false);
    expect(isCurrent(item(null), MIDNIGHT)).toBe(true);
  });

  it("un cierre que todavía no empieza no está vigente", () => {
    const start = Date.parse("2026-12-22T12:00:00Z");
    expect(isCurrent(item(null, "closure"), start - 1)).toBe(false);
    expect(isCurrent(item(null, "closure"), start)).toBe(true);
  });

  it("una promoción vale hasta el final de su último día", () => {
    const promotion = { tier: "featured", startsOn: "2026-12-20", endsOn: "2026-12-22" };
    const business = { promotions: [promotion as Promotion] } as BusinessInfo;
    expect(activePromotion(business, limaToday(MIDNIGHT - 1))).not.toBeNull();
    expect(activePromotion(business, limaToday(MIDNIGHT))).toBeNull();
  });

  it("una convocatoria pasa de «mañana» a «hoy» a medianoche, y luego se cierra", () => {
    const closes = "2026-12-23T18:00:00-05:00";
    expect(closingPhrase(closes, MIDNIGHT - 1)).toBe("Cierra mañana");
    expect(closingPhrase(closes, MIDNIGHT)).toBe("Cierra hoy");
    expect(closingPhrase(closes, Date.parse(closes))).toBe("Cerrada");
    expect(jobValidity({ closes_at: closes, expired_at: null }, Date.parse(closes) + 1)).toBe(
      "expired",
    );
  });

  it("el elenco de los Negritos se retira al terminar el 20 de enero", () => {
    expect(toLimaDay(NEGRITOS_CAST_UNTIL - 1)).toBe("2027-01-20");
    expect(toLimaDay(NEGRITOS_CAST_UNTIL)).toBe("2027-01-21");
  });
});

describe("fechas que escribe una persona", () => {
  it("«hoy» es el día de Perú, aunque en UTC ya sea mañana", () => {
    const now = new Date("2026-12-23T03:00:00Z");
    expect(toOccurredAt("", "21:30", now)?.toISOString()).toBe("2026-12-23T02:30:00.000Z");
    // Una hora que aún no llega se queda en el momento actual.
    expect(toOccurredAt("2026-12-22", "23:30", now)).toEqual(now);
    expect(toOccurredAt("2026-12-21", "", now)?.toISOString()).toBe("2026-12-21T17:00:00.000Z");
  });

  it("un aviso conserva la fecha futura", () => {
    const now = new Date(MIDNIGHT);
    expect(toMoment("notice", "2026-12-31", "23:59", now)?.toISOString()).toBe(
      "2027-01-01T04:59:00.000Z",
    );
    expect(toMoment("notice", "", "10:00", now)).toBeUndefined();
  });

  it("el archivo de calendario usa el día de Perú", () => {
    const event = {
      ref: "prueba",
      title: "Prueba",
      summary: "",
      district: null,
      date: "2026-12-31T05:00:00Z",
      days: { first: "2026-12-31", last: "2026-12-31" },
      agenda: { startsAt: "2026-12-31T05:00:00Z", endsAt: null, allDay: true, stops: [] },
    } as unknown as CityItem;
    const withAgenda = {
      ...event,
      agenda: { ...event.agenda, confirmation: "confirmed" },
    } as CityItem;
    const ics = toIcs(withAgenda, "https://example.test/evento", MIDNIGHT);
    expect(ics).toContain("DTSTART;VALUE=DATE:20261231");
    expect(ics).toContain("DTEND;VALUE=DATE:20270101");
  });
});

it("ningún otro archivo convierte la hora de Perú por su cuenta", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" })
    .map((name) => name.replaceAll("\\", "/"))
    .filter((name) => /\.tsx?$/.test(name) && !/^test\/|lib\/lima-time\.ts$/.test(name));
  expect(files.length).toBeGreaterThan(200);
  const own = /-05:00|America\/Lima|3_600_000|86_400_000|3600000|86400000/;
  expect(files.filter((name) => own.test(readFileSync(join("src", name), "utf8")))).toEqual([]);
});
