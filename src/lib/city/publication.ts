// Publicaciones: noticias, avisos y lo que afecta a calles, luz, obras y alertas.
import { z } from "zod";

import { readDocuments, toWork, workFields } from "@/domains/works/data";
import { alertLevels } from "@/lib/alerts";
import { formatDay, formatMoment } from "@/lib/calendar";
import type { AlertInfo, CityItem, PowerInfo, TrafficInfo } from "@/lib/city-item";
import { toLimaDay } from "@/lib/lima-time";
import { powerTypes } from "@/lib/power";
import { incidentTypes } from "@/lib/traffic";
import { workTypes } from "@/lib/works";
import { kindLabels, verificationLabels } from "./labels";
import {
  category,
  common,
  facts,
  pointFacts,
  text,
  toPhotos,
  toPoint,
  toSource,
  toVideos,
} from "./rows";

export const newsOrigins: Record<string, string> = {
  institution: "Institución pública",
  municipality: "Municipalidad",
  regional_government: "Gobierno Regional",
  service_company: "Empresa de servicios",
  local_media: "Medio local",
  official_page: "Página oficial",
  press_release: "Comunicado institucional",
  citizen_report: "Reporte ciudadano verificado",
  manual: "Fuente registrada por el equipo",
};

const newsMedia = z.object({
  kind: z.enum(["image", "video"]),
  url: z.string(),
  youtube_id: z.string().nullable(),
  title: z.string(),
  alt_text: z.string().nullable(),
  author: z.string().nullable(),
  license: z.string().nullable(),
  license_url: z.string().nullable(),
  source_url: z.string().nullable(),
  is_official: z.boolean(),
});

export const publication = z
  .object({
    ...common,
    title: z.string(),
    kind: z.enum(["editorial", "community", "agenda", "guide"]),
    published_at: z.string(),
    expires_at: z.string().nullable(),
    category,
    body: z.string().default(""),
    verified_on: z.string().nullish().default(null),
    location_verified_on: z.string().nullish().default(null),
    latitude: z.number().nullish().default(null),
    longitude: z.number().nullish().default(null),
    status: z.enum(["published", "needs_update"]).default("published"),
    origin: z.string().default("manual"),
    byline: text,
    occurred_at: text,
    consulted_on: text,
    edited_at: text,
    update_note: text,
    correction_note: text,
    corrected_at: text,
    seo_title: text,
    seo_description: text,
    featured_position: z.number().nullish().default(null),
    place: z.object({ slug: z.string(), name: z.string() }).nullish().default(null),
    event: z
      .object({ slug: z.string(), title: z.string(), starts_at: z.string() })
      .nullish()
      .default(null),
    media: z.array(newsMedia).default([]),
    tags: z.array(z.string()).default([]),
    incident_type: text,
    road_state: z.enum(["normal", "restringida", "interrumpida"]).nullish().default(null),
    road_scope: z.enum(["urbana", "departamental", "nacional"]).nullish().default(null),
    road_name: text,
    cause: text,
    detour: text,
    route_path: z
      .array(z.tuple([z.number(), z.number()]))
      .nullish()
      .default(null),
    power_type: text,
    power_state: z.enum(["scheduled", "active", "resolved", "unconfirmed"]).nullish().default(null),
    institution: text,
    affected_area: text,
    restores_at: text,
    advice: text,
    checked_at: text,
    ...workFields,
    documents: z.array(z.string()).nullish().default(null),
    alert_type: text,
    alert_level: z
      .enum(["informativa", "preventiva", "importante", "alta", "critica"])
      .nullish()
      .default(null),
    level_basis: text,
    alert_state: z.enum(["active", "resolved", "cancelled"]).nullish().default(null),
    issued_at: text,
    close_condition: text,
    closed_at: text,
  })
  .transform((row): CityItem => {
    const fromCitizens = row.origin === "citizen_report";
    const from =
      fromCitizens && !row.source && !row.source_url
        ? { name: "Reporte ciudadano verificado por NexoCiudad", url: null }
        : toSource(row);
    const updating = row.status === "needs_update";
    const gallery = toPhotos(row.media);
    const videos = toVideos(row.media);
    // Un punto sin comprobar no llega al mapa.
    const point = row.location_verified_on ? toPoint(row) : null;
    const traffic: TrafficInfo | undefined = row.incident_type
      ? {
          type: row.incident_type,
          state: row.road_state,
          scope: row.road_scope,
          road: row.road_name,
          cause: row.cause,
          detour: row.detour,
          startsAt: row.occurred_at,
          verifiedOn: row.verified_on,
          route: row.location_verified_on ? row.route_path : null,
        }
      : undefined;
    const power: PowerInfo | undefined = row.power_type
      ? {
          type: row.power_type,
          state: row.power_state,
          institution: row.institution,
          area: row.affected_area,
          startsAt: row.occurred_at,
          restoresAt: row.restores_at,
          advice: row.advice,
          checkedAt: row.checked_at,
        }
      : undefined;
    const work = toWork(row);
    const alert: AlertInfo | undefined =
      row.alert_type && row.alert_level
        ? {
            type: row.alert_type,
            level: row.alert_level,
            basis: row.level_basis,
            state: row.alert_state ?? "active",
            institution: row.institution,
            area: row.affected_area,
            advice: row.advice,
            issuedAt: row.issued_at,
            startsAt: row.occurred_at,
            closeCondition: row.close_condition,
            closedAt: row.closed_at,
            editedAt: row.edited_at,
            checkedAt: row.checked_at,
            documents: readDocuments(row.documents),
          }
        : undefined;
    // Su ficha ya muestra las fechas con su propio formato.
    const own = traffic ?? power ?? work ?? alert;
    return {
      type: "publication",
      ref: row.slug,
      category: row.category.slug,
      title: row.title,
      summary: row.summary,
      district: row.district?.name ?? null,
      kind: traffic
        ? (incidentTypes[traffic.type] ?? "Incidencia vial")
        : power
          ? (powerTypes[power.type] ?? "Electricidad")
          : work
            ? (workTypes[work.type] ?? "Obra pública")
            : alert
              ? `Alerta ${alertLevels[alert.level].toLowerCase()}`
              : kindLabels[row.kind],
      tag: updating ? "En actualización" : verificationLabels[row.verification],
      source: from,
      date: row.published_at,
      dateLabel: formatDay(toLimaDay(row.published_at)),
      updated: formatMoment(row.updated_at),
      until: row.expires_at,
      status: `${kindLabels[row.kind]} · Fuente: ${from.name}`,
      days: null,
      facts: [
        ...facts(
          [
            "Fecha del hecho",
            own ? null : row.occurred_at && formatDay(toLimaDay(row.occurred_at)),
          ],
          ["Publicado", formatMoment(row.published_at)],
          ["Actualizado", row.edited_at && formatMoment(row.edited_at)],
          ["Verificado", own ? null : row.verified_on && formatDay(row.verified_on)],
          ["Fuente consultada", row.consulted_on && formatDay(row.consulted_on)],
        ),
        ...pointFacts(point),
      ],
      point,
      body: row.body,
      tags: row.tags,
      ...(traffic && { traffic }),
      ...(power && { power }),
      ...(work && { work }),
      ...(alert && { alert }),
      ...(own && { changedAt: row.edited_at ?? row.published_at }),
      news: {
        // Una incidencia vence en horas o días: va en su categoría, no en Noticias.
        isNews: !own && (row.kind === "editorial" || row.kind === "community"),
        updating,
        updateNote: row.update_note,
        correction:
          row.correction_note && row.corrected_at
            ? { note: row.correction_note, date: formatMoment(row.corrected_at) }
            : null,
        originLabel: row.origin === "manual" ? null : (newsOrigins[row.origin] ?? null),
        fromCitizens,
        byline: row.byline,
        featured: row.featured_position,
        image: gallery[0] ?? null,
        publishedAt: row.published_at,
        editedAt: row.edited_at,
        seo: { title: row.seo_title, description: row.seo_description },
        place: row.place,
        event: row.event && {
          slug: row.event.slug,
          title: row.event.title,
          day: formatDay(toLimaDay(row.event.starts_at)),
        },
        gallery,
        videos,
      },
    };
  });
