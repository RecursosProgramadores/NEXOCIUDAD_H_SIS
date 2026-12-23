// Calles cerradas ahora.
import { z } from "zod";

import { formatDay, formatMoment } from "@/lib/calendar";
import type { CityItem } from "@/lib/city-item";
import { toLimaDay } from "@/lib/lima-time";
import { coordinates, facts, named, pointFacts, source, toPoint } from "./rows";

export const closure = z
  .object({
    id: z.string(),
    street: z.string(),
    reason: z.string(),
    ...coordinates,
    starts_at: z.string(),
    expires_at: z.string(),
    updated_at: z.string(),
    origin: z.string(),
    district: named,
    source,
  })
  .transform((row): CityItem => {
    const until = formatMoment(row.expires_at);
    const point = toPoint(row);
    return {
      type: "closure",
      ref: row.id,
      category: "transito",
      title: `Calle cerrada: ${row.street}`,
      summary: row.reason,
      district: row.district?.name ?? null,
      kind: "Cierre de calle",
      tag: "Cierre vigente",
      source:
        row.origin === "official_source" && row.source
          ? row.source
          : { name: "Reporte ciudadano revisado por NexoCiudad", url: null },
      date: row.starts_at,
      dateLabel: `Desde el ${formatDay(toLimaDay(row.starts_at))}`,
      updated: formatMoment(row.updated_at),
      until: row.expires_at,
      status: `Previsto hasta el ${until}`,
      days: null,
      facts: [
        ...facts(["Desde", formatMoment(row.starts_at)], ["Previsto hasta", until]),
        ...pointFacts(point),
      ],
      point,
      body: "",
      changedAt: row.updated_at,
      traffic: {
        type: "cierre",
        state: "interrumpida",
        scope: "urbana",
        road: row.street,
        cause: null,
        detour: null,
        startsAt: row.starts_at,
        verifiedOn: null,
        route: null,
      },
    };
  });
