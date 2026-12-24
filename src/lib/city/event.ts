// Eventos y campañas de salud.
import { z } from "zod";

import { formatDay, formatMoment } from "@/lib/calendar";
import type { CityItem } from "@/lib/city-item";
import { DAY, toLimaDay } from "@/lib/lima-time";
import { verificationLabels } from "./labels";
import { category, common, facts, pointFacts, text, toPoint, toSource, venue } from "./rows";

export const event = z
  .object({
    ...common,
    title: z.string(),
    starts_at: z.string(),
    ends_at: z.string().nullable(),
    all_day: z.boolean(),
    venue_name: z.string().nullable(),
    organizer: z.string().nullable(),
    place: venue,
    category: category.nullable(),
    description: z.string().default(""),
    status: z.enum(["published", "cancelled"]).default("published"),
    event_type: z.string().default("otro"),
    confirmation: z
      .enum(["confirmed", "pending_confirmation", "changed", "cancelled"])
      .default("pending_confirmation"),
    change_note: z.string().nullish().default(null),
    start_point: z.string().nullish().default(null),
    end_point: z.string().nullish().default(null),
    route_stops: z.array(z.string()).default([]),
    start_latitude: z.number().nullish().default(null),
    start_longitude: z.number().nullish().default(null),
    end_latitude: z.number().nullish().default(null),
    end_longitude: z.number().nullish().default(null),
    route_path: z
      .array(z.tuple([z.number(), z.number()]))
      .nullish()
      .default(null),
    location_verified_on: z.string().nullish().default(null),
    image_url: z.string().nullish().default(null),
    image_alt: z.string().nullish().default(null),
    image_credit: z.string().nullish().default(null),
    video_url: z.string().nullish().default(null),
    public_contact: z.string().nullish().default(null),
    verified_on: z.string().nullish().default(null),
    group: z
      .object({
        slug: z.string(),
        name: z.string(),
        summary: z.string(),
        organizer: z.string().nullable(),
      })
      .nullish()
      .default(null),
    group_history: z.object({ history: z.string() }).nullish().default(null),
    health_theme: text,
    audience: text,
    requirements: text,
    schedule_note: text,
  })
  .transform((row): CityItem => {
    const first = toLimaDay(row.starts_at);
    // Un evento que termina a las 00:00 no ocupa el día siguiente.
    const last = row.ends_at
      ? toLimaDay(
          new Date(Math.max(Date.parse(row.starts_at), Date.parse(row.ends_at) - 1)).toISOString(),
        )
      : first;
    const show = (moment: string) =>
      row.all_day ? formatDay(toLimaDay(moment)) : formatMoment(moment);
    const starts = show(row.starts_at);
    const where = row.venue_name ?? row.place?.name;
    // Los puntos propios del evento solo valen comprobados; si no, el del lugar publicado.
    const checked = row.location_verified_on !== null;
    const start = checked
      ? toPoint({ latitude: row.start_latitude, longitude: row.start_longitude })
      : null;
    const end = checked
      ? toPoint({ latitude: row.end_latitude, longitude: row.end_longitude })
      : null;
    const point = start ?? toPoint(row.place);
    const cancelled = row.status === "cancelled" || row.confirmation === "cancelled";
    const confirmation = cancelled ? "cancelled" : row.confirmation;
    const organizer = row.organizer ?? row.group?.organizer ?? null;
    const campaign =
      row.event_type === "salud"
        ? {
            theme: row.health_theme,
            audience: row.audience,
            requirements: row.requirements,
            schedule: row.schedule_note,
          }
        : undefined;
    // En una campaña, lo que falta se dice: nadie debe acudir por una suposición.
    const orAsk = (value: string | null | undefined) =>
      value ?? (campaign ? "Consultar con la institución responsable" : null);
    return {
      type: "event",
      ref: row.slug,
      category: row.category?.slug ?? "eventos",
      title: row.title,
      summary: row.summary,
      district: row.district?.name ?? null,
      kind: campaign ? "Campaña de salud" : "Evento",
      tag: verificationLabels[row.verification],
      source: toSource(row),
      date: row.starts_at,
      dateLabel: formatDay(first),
      updated: formatMoment(row.updated_at),
      // Sin hora de fin, la base lo mantiene público un día.
      until: row.ends_at ?? new Date(Date.parse(row.starts_at) + DAY).toISOString(),
      status: [starts, where].filter(Boolean).join(" · "),
      days: { first, last },
      facts: [
        ...facts(
          ["Empieza", starts],
          ["Termina", row.ends_at && (row.all_day ? formatDay(last) : show(row.ends_at))],
          ["Horario", campaign && orAsk(campaign.schedule)],
          ["Lugar", orAsk(where)],
          ["Dirección", row.place?.address],
          [campaign ? "Institución responsable" : "Organiza", organizer],
          ["Quién puede participar", campaign && orAsk(campaign.audience)],
          ["Requisitos", campaign && orAsk(campaign.requirements)],
          [campaign ? "Teléfono" : "Contacto", orAsk(row.public_contact)],
          ["Datos verificados", row.verified_on && formatDay(row.verified_on)],
        ),
        ...pointFacts(point),
      ],
      point,
      body: [row.description, row.group_history?.history ?? ""].filter(Boolean).join("\n\n"),
      ...(campaign && { campaign }),
      agenda: {
        eventType: row.event_type,
        confirmation,
        changeNote: row.change_note,
        cancelled,
        startsAt: row.starts_at,
        endsAt: row.ends_at,
        allDay: row.all_day,
        venue: where ?? null,
        organizer,
        publicContact: row.public_contact,
        group: row.group
          ? {
              slug: row.group.slug,
              name: row.group.name,
              summary: row.group.summary,
              organizer: row.group.organizer,
            }
          : null,
        startPoint: row.start_point,
        endPoint: row.end_point,
        stops: row.route_stops,
        start,
        end,
        route: checked && row.route_path ? row.route_path : null,
        image:
          row.image_url && row.image_alt && row.image_credit
            ? { url: row.image_url, alt: row.image_alt, credit: row.image_credit }
            : null,
        video: row.video_url,
        verifiedOn: row.verified_on,
      },
    };
  });
