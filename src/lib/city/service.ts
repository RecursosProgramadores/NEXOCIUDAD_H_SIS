// Servicios, trámites, transporte y oportunidades educativas.
import { z } from "zod";

import { formatDay, formatMoment } from "@/lib/calendar";
import type { CityItem, EducationInfo } from "@/lib/city-item";
import { educationStatus, educationStatuses, educationTypes } from "@/lib/education";
import { toLimaDay } from "@/lib/lima-time";
import { transportTypes } from "@/lib/traffic";
import { verificationLabels } from "./labels";
import {
  category,
  common,
  coordinates,
  facts,
  phoneHref,
  pointFacts,
  text,
  toPoint,
  toSource,
} from "./rows";

const serviceVenue = z
  .object({
    slug: z.string().optional(),
    name: z.string(),
    address: z.string().nullable(),
    ...coordinates,
    location_verified_on: text,
    district: z.object({ name: z.string(), slug: z.string() }).nullish(),
  })
  .nullable();

const serviceRow = z.object({
  ...common,
  name: z.string(),
  requirements: z.array(z.string()),
  schedule: z.string().nullable(),
  cost: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  website_url: z.string().nullable(),
  published_at: z.string(),
  coverage: text,
  verified_on: text,
  place: serviceVenue,
  category,
  procedure_topic: text,
  steps: z.array(z.string()).default([]),
  audience: text,
  duration: text,
  modality: z.enum(["online", "presencial", "mixta"]).nullish().default(null),
  transport_type: text,
  operator: text,
  origin: text,
  destination: text,
  stops: z.array(z.string()).default([]),
  authorization_ref: text,
  education_type: text,
  education_level: text,
  opens_at: text,
  closes_at: text,
  venue: text,
});

type ServiceRow = z.output<typeof serviceRow>;

const toService = (row: ServiceRow): CityItem => ({
  type: "service",
  ref: row.slug,
  category: row.category.slug,
  title: row.name,
  summary: row.summary,
  district: row.district?.name ?? null,
  kind: "Servicio",
  tag: verificationLabels[row.verification],
  source: toSource(row),
  date: row.published_at,
  dateLabel: formatDay(toLimaDay(row.published_at)),
  updated: formatMoment(row.updated_at),
  until: null,
  status: row.schedule ? `Servicio · ${row.schedule}` : "Servicio",
  days: null,
  facts: [
    ...facts(
      ["Horario", row.schedule],
      // Sin distrito, la cobertura ya sale como zona.
      ["Cobertura", row.district && row.coverage],
      ["Costo", row.cost],
      ["Teléfono", row.phone, phoneHref(row.phone)],
      ["Comprobado", row.verified_on && formatDay(row.verified_on)],
      ["Correo", row.email, row.email ? `mailto:${row.email}` : undefined],
      ["Sitio web", row.website_url, row.website_url ?? undefined],
      ["Lugar", row.place?.name],
      ["Dirección", row.place?.address],
    ),
    ...pointFacts(toPoint(row.place)),
  ],
  point: toPoint(row.place),
  body: row.requirements.length
    ? `Requisitos:\n${row.requirements.map((item) => `• ${item}`).join("\n")}`
    : "",
  service: {
    phone: row.phone,
    phoneHref: phoneHref(row.phone),
    schedule: row.schedule,
    coverage: row.coverage,
    verifiedOn: row.verified_on,
  },
});

export const service = serviceRow.transform((row): CityItem => {
  const item = toService(row);
  if (row.transport_type)
    return {
      ...item,
      kind: transportTypes[row.transport_type] ?? "Transporte",
      status: `${row.origin} – ${row.destination}`,
      facts: [],
      point: null,
      transit: {
        type: row.transport_type,
        operator: row.operator,
        origin: row.origin,
        destination: row.destination,
        stops: row.stops,
        schedule: row.schedule,
        fare: row.cost,
        authorization: row.authorization_ref,
        verifiedOn: row.verified_on,
      },
    };
  if (row.education_type) {
    const education: EducationInfo = {
      type: row.education_type,
      level: row.education_level ?? "todos",
      institution: row.operator ?? "Institución por confirmar",
      place: row.place?.slug
        ? { slug: row.place.slug, name: row.place.name, address: row.place.address }
        : null,
      audience: row.audience,
      requirements: row.requirements,
      modality: row.modality,
      opensAt: row.opens_at,
      closesAt: row.closes_at,
      dates: row.schedule,
      venue: row.venue,
      coverage: row.coverage,
      cost: row.cost,
      officialUrl: row.website_url ?? row.source_url ?? "",
      verifiedOn: row.verified_on,
    };
    return {
      ...item,
      kind: educationTypes[education.type] ?? "Educación",
      status: educationStatuses[educationStatus(education, Date.now())],
      facts: [],
      body: "",
      point: null,
      until: row.closes_at,
      // Quien responde es la institución, no solo la página enlazada.
      source: row.source ? item.source : { name: education.institution, url: row.source_url },
      education,
    };
  }
  if (!row.procedure_topic) return item;
  // La ficha del trámite muestra estos datos con su propio formato.
  return {
    ...item,
    kind: "Trámite",
    status: "Trámite",
    facts: [],
    body: "",
    point: row.place?.location_verified_on ? toPoint(row.place) : null,
    procedure: {
      topic: row.procedure_topic,
      institution: row.place?.slug
        ? {
            slug: row.place.slug,
            name: row.place.name,
            address: row.place.address,
            district: row.place.district?.name ?? null,
            districtSlug: row.place.district?.slug ?? null,
          }
        : null,
      audience: row.audience,
      requirements: row.requirements,
      steps: row.steps,
      cost: row.cost,
      duration: row.duration,
      modality: row.modality,
      officialUrl: row.website_url,
      verifiedOn: row.verified_on,
    },
  };
});
