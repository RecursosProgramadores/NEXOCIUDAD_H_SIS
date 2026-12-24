// Participaciones ciudadanas aprobadas.
import { z } from "zod";

import { formatDay, formatMoment } from "@/lib/calendar";
import type { CityItem } from "@/lib/city-item";
import { kindInfo, publicKinds, publicStatuses } from "@/lib/community";
import { DAY, toLimaDay } from "@/lib/lima-time";
import { PENDING_REPORT, TRAFFIC } from "@/lib/traffic";
import { category, facts, named, pointFacts, toPoint } from "./rows";

/** El resumen lo escribe el equipo: el texto original y el contacto no salen de la base. */
export const community = z
  .object({
    public_slug: z.string(),
    public_title: z.string(),
    public_summary: z.string(),
    public_place: z.string().nullable(),
    public_response: z.string().nullable(),
    public_event_at: z.string().nullable(),
    public_latitude: z.number().nullable(),
    public_longitude: z.number().nullable(),
    kind: z.enum(publicKinds),
    status: z.enum(["published", "in_progress", "resolved"]),
    published_at: z.string(),
    resolved_at: z.string().nullable(),
    public_updated_at: z.string().nullable(),
    district: named,
    category,
    topic: z.object({ slug: z.string().optional(), label: z.string() }).nullable(),
  })
  .transform((row): CityItem => {
    const kind = kindInfo[row.kind].name;
    const point = toPoint({ latitude: row.public_latitude, longitude: row.public_longitude });
    // Que esté publicado no lo confirma: pasa a cierre o incidencia cuando alguien lo comprueba.
    const unconfirmed =
      row.category.slug === TRAFFIC && row.kind === "report" && row.status === "published";
    const eventLabel = row.public_event_at && formatMoment(row.public_event_at);
    return {
      type: "community",
      ref: row.public_slug,
      category: row.category.slug,
      title: row.public_title,
      summary: row.public_summary,
      district: row.district?.name ?? null,
      kind,
      tag: unconfirmed ? "Pendiente de confirmación" : publicStatuses[row.status].name,
      changedAt: row.public_updated_at ?? row.published_at,
      source: { name: "Participación ciudadana revisada por NexoCiudad", url: null },
      date: row.published_at,
      dateLabel: formatDay(toLimaDay(row.published_at)),
      updated: formatMoment(row.public_updated_at ?? row.published_at),
      until: row.public_event_at && new Date(Date.parse(row.public_event_at) + DAY).toISOString(),
      status: unconfirmed ? PENDING_REPORT : publicStatuses[row.status].name,
      days: null,
      facts: [
        ...facts(
          ["Categoría", row.topic?.label],
          ["Lugar", row.public_place],
          ["Fecha de la actividad", eventLabel],
          ["Publicado", formatMoment(row.published_at)],
          ["Resuelto", row.resolved_at && formatMoment(row.resolved_at)],
        ),
        ...pointFacts(point),
      ],
      point,
      body: "",
      community: {
        kind: row.kind,
        topic: row.topic?.label ?? kind,
        topicSlug: row.topic?.slug ?? null,
        status: row.status,
        place: row.public_place,
        response: row.public_response,
        eventLabel,
      },
    };
  });
