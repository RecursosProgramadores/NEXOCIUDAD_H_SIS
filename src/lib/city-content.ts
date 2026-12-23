// Contenido público de la ciudad: publicaciones, eventos, servicios, lugares, cierres y
// participaciones ciudadanas aprobadas.
//
// Solo llega lo aprobado en el panel. La base decide qué es público (publicado y vigente); aquí
// se pide además el estado de forma explícita. Nunca se rellena con ejemplos.
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { alertLevels, alertTypes, type AlertInfo } from "@/lib/alerts";
import { formatDay, formatMoment, toLimaDay } from "@/lib/calendar";
import { businessTypes, promotionLabels, verifiedViaNames, type Promotion } from "@/lib/commerce";
import { kindInfo, publicKinds, publicStatuses, type CommunityInfo } from "@/lib/community";
import { ALL_DISTRICTS } from "@/lib/district-choice";
import {
  EDUCATION,
  educationStatus,
  educationStatuses,
  educationTypes,
  schoolKinds,
  type EducationInfo,
  type SchoolInfo,
} from "@/lib/education";
import type { Coordinates } from "@/lib/map-config";
import { getApiConfig, request, requireConfig } from "@/lib/nexociudad-api";
import { normalizeText, type CityCategory } from "@/lib/nexociudad-data";
import { powerTypes, type PowerInfo } from "@/lib/power";
import { amountKinds, readDocuments, workStates, workTypes, type WorkInfo } from "@/lib/works";
import { topicNames } from "@/lib/tourism";
import {
  incidentTypes,
  PENDING_REPORT,
  terminalKinds,
  TRAFFIC,
  transportTypes,
  type TerminalInfo,
  type TrafficInfo,
  type TransitInfo,
} from "@/lib/traffic";

export type CityItemType = "publication" | "event" | "service" | "place" | "closure" | "community";
export type Fact = { label: string; value: string; href?: string };

type Named = { slug: string; name: string };
export type TourismPhoto = {
  url: string;
  alt: string;
  /** Lugar de la foto, si no es el mismo de la ficha. */
  place?: string;
  author: string;
  license: string;
  licenseUrl: string | null;
  sourceUrl: string | null;
};
export type TourismVideo = { id: string; title: string; channel: string; official: boolean };
/** Lo que una ficha turística añade a un lugar. */
export type TourismInfo = {
  province: Named | null;
  districtSlug: string | null;
  locality: string | null;
  topics: string[];
  /** Primera foto aprobada. */
  image: TourismPhoto | null;
  featured: number | null;
  verifiedOn: string | null;
  officialUrl: string | null;
  howToGetThere: string | null;
  safety: string | null;
  practical: {
    facts: { label: string; value: string | null }[];
    sourceUrl: string | null;
    checkedOn: string | null;
  };
  /** Vacíos en los listados: solo se descargan en la página de detalle. */
  photos: TourismPhoto[];
  videos: TourismVideo[];
  sources: { title: string; url: string; official: boolean; checkedOn: string }[];
};

/** Lo que el directorio de salud añade a un lugar. */
export type FacilityInfo = {
  type: string;
  category: string | null;
  operator: string | null;
  province: string | null;
  districtSlug: string | null;
  address: string | null;
  phone: string | null;
  phoneHref: string | undefined;
  officialUrl: string | null;
  hours: string | null;
  services: string[];
  verifiedOn: string | null;
  image: TourismPhoto | null;
};

/** Lo que el directorio de instituciones añade a un lugar. */
export type InstitutionInfo = {
  type: string;
  responsible: string | null;
  districtSlug: string | null;
  address: string | null;
  hours: string | null;
  phone: string | null;
  phoneHref: string | undefined;
  email: string | null;
  officialUrl: string | null;
  services: string[];
  verifiedOn: string | null;
  featured: number | null;
  image: TourismPhoto | null;
};

/** Lo que el directorio de comercios añade a un lugar. */
export type BusinessInfo = {
  type: string;
  mode: string;
  districtSlug: string | null;
  address: string | null;
  hours: string | null;
  phone: string | null;
  phoneHref: string | undefined;
  whatsapp: string | null;
  socialUrl: string | null;
  website: string | null;
  verifiedOn: string | null;
  image: TourismPhoto | null;
  /** Espacios pagados. Puede traer alguno que aún no empieza o ya venció: usar `activePromotion`. */
  promotions: Promotion[];
};

export type Modality = "online" | "presencial" | "mixta";
/** Lo que un trámite añade a un servicio. `null` o vacío: la fuente oficial no lo dice. */
export type ProcedureInfo = {
  topic: string;
  /** `null` si la institución todavía no está publicada. */
  institution: {
    slug: string;
    name: string;
    address: string | null;
    district: string | null;
    districtSlug: string | null;
  } | null;
  audience: string | null;
  requirements: string[];
  steps: string[];
  cost: string | null;
  duration: string | null;
  modality: Modality | null;
  officialUrl: string | null;
  verifiedOn: string | null;
};

/** Lo que una campaña de salud añade a un evento. */
export type CampaignInfo = {
  theme: string | null;
  audience: string | null;
  requirements: string | null;
  schedule: string | null;
};

export type Confirmation = "confirmed" | "pending_confirmation" | "changed" | "cancelled";

/** Lo que la agenda añade a un evento. Cada fecha de una cuadrilla es un evento aparte. */
export type AgendaInfo = {
  eventType: string;
  confirmation: Confirmation;
  /** Qué cambió o por qué se canceló. Lo escribe el equipo para el público. */
  changeNote: string | null;
  cancelled: boolean;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  venue: string | null;
  organizer: string | null;
  /** Contacto institucional o autorizado. Nunca el de quien envió el registro. */
  publicContact: string | null;
  group: { slug: string; name: string; summary: string; organizer: string | null } | null;
  startPoint: string | null;
  endPoint: string | null;
  stops: string[];
  /** Solo con ubicación comprobada. */
  start: Coordinates | null;
  end: Coordinates | null;
  route: Coordinates[] | null;
  image: { url: string; alt: string; credit: string } | null;
  video: string | null;
  verifiedOn: string | null;
};

/** Lo que una publicación añade como noticia. */
export type NewsInfo = {
  /** Editorial o Comunidad. Las guías y la agenda no son noticias. */
  isNews: boolean;
  /** Ya no se muestra como actualidad: se está corrigiendo o ampliando. */
  updating: boolean;
  updateNote: string | null;
  correction: { note: string; date: string } | null;
  /** Qué clase de fuente es. `null` si el equipo no la clasificó. */
  originLabel: string | null;
  fromCitizens: boolean;
  byline: string | null;
  featured: number | null;
  image: TourismPhoto | null;
  publishedAt: string;
  /** Último cambio de fondo después de publicarla. */
  editedAt: string | null;
  seo: { title: string | null; description: string | null };
  place: { slug: string; name: string } | null;
  event: { slug: string; title: string; day: string } | null;
  /** Vacíos en los listados. */
  gallery: TourismPhoto[];
  videos: TourismVideo[];
};

export type CityItem = {
  type: CityItemType;
  /** Slug o, en los cierres, identificador. Es lo que va en la dirección de la página. */
  ref: string;
  category: string;
  title: string;
  summary: string;
  /** `null` significa toda la ciudad. */
  district: string | null;
  kind: string;
  /** Nivel de verificación, o la vigencia en los cierres. */
  tag: string;
  source: { name: string; url: string | null };
  /** Momento de publicación, o de inicio en eventos y cierres. */
  date: string;
  dateLabel: string;
  /** Última modificación, en hora de Perú. */
  updated: string;
  /** Momento en que deja de estar vigente, o `null` si no caduca. */
  until: string | null;
  status: string;
  /** Primer y último día en la agenda. Solo eventos. */
  days: { first: string; last: string } | null;
  facts: Fact[];
  /** Punto exacto, si se conoce. El mapa nunca lo deduce de una dirección. */
  point: Coordinates | null;
  /** Vacío en los listados: solo se descarga en la página de detalle. */
  body: string;
  /** Solo en los lugares del catálogo turístico. */
  tourism?: TourismInfo;
  /** Solo en las participaciones ciudadanas. */
  community?: CommunityInfo;
  /** Solo en los eventos. */
  agenda?: AgendaInfo;
  /** Solo en los establecimientos de salud. */
  facility?: FacilityInfo;
  /** Solo en las instituciones. */
  institution?: InstitutionInfo;
  /** Solo en los comercios. */
  business?: BusinessInfo;
  /** Solo en los trámites. */
  procedure?: ProcedureInfo;
  /** Solo en las campañas de salud. */
  campaign?: CampaignInfo;
  /** Solo en las incidencias viales y los cierres. */
  traffic?: TrafficInfo;
  /** Solo en los avisos de electricidad. */
  power?: PowerInfo;
  /** Solo en las obras públicas. */
  work?: WorkInfo;
  /** Solo en las alertas oficiales. */
  alert?: AlertInfo;
  /** Solo en las rutas de transporte. */
  transit?: TransitInfo;
  /** Solo en los terminales y paraderos. */
  terminal?: TerminalInfo;
  /** Solo en las oportunidades educativas. */
  education?: EducationInfo;
  /** Solo en las instituciones educativas. */
  school?: SchoolInfo;
  /** Último cambio de fondo, sin formato. Solo en lo que puede cambiar en horas. */
  changedAt?: string;
  /** Solo en las publicaciones. */
  news?: NewsInfo;
  /** Etiquetas internas de una publicación. */
  tags?: string[];
  /** Contacto de un servicio, con la fecha en que se comprobó. */
  service?: {
    phone: string | null;
    phoneHref: string | undefined;
    schedule: string | null;
    coverage: string | null;
    verifiedOn: string | null;
  };
};

export const itemKey = (item: CityItem) => `${item.type}-${item.ref}`;

const PAGE_SIZE = 200;
/** Los lugares no caducan: se acumulan mucho más que el resto. */
const PLACES_LIMIT = 1000;
const verificationLabels = {
  unverified: "Sin verificar",
  verified: "Verificado",
  official: "Fuente oficial",
};

/** «Sin verificar» junto a «Verificado el…» se contradice: aquí solo se distingue si la fuente es oficial. */
export const sourceLabel = (item: CityItem) =>
  item.tag === verificationLabels.official ? "Fuente oficial" : "Fuente";
const kindLabels = {
  editorial: "Editorial",
  community: "Comunidad",
  agenda: "Agenda",
  guide: "Guía",
};
/** Nombre de cada tipo de lugar y el tema en el que aparece. */
export const facilityNames: Record<string, string> = {
  hospital: "Hospital",
  policlinico: "Policlínico",
  "centro-salud": "Centro de salud",
  "salud-mental": "Centro de salud mental",
  "puesto-salud": "Puesto de salud",
  consultorio: "Consultorio",
  farmacia: "Farmacia",
};
export const institutionNames: Record<string, string> = {
  municipalidad: "Municipalidad",
  "gobierno-regional": "Gobierno regional",
  registros: "Registros e identidad",
  tributos: "Tributos",
  salud: "Salud",
  educacion: "Educación",
  trabajo: "Trabajo",
  seguridad: "Seguridad",
  justicia: "Justicia",
  "servicios-basicos": "Agua y electricidad",
  banco: "Banco",
  atencion: "Atención al ciudadano",
  otro: "Institución",
};
const placeTypes: Record<string, { label: string; category: string }> = {
  institution: { label: "Institución", category: "tramites" },
  education: { label: "Educación", category: "educacion" },
  culture: { label: "Cultura", category: "turismo" },
  tourism: { label: "Turismo", category: "turismo" },
  commerce: { label: "Comercio", category: "comercio" },
  transport: { label: "Transporte", category: "transito" },
  public_space: { label: "Espacio público", category: "turismo" },
};
const otherPlace = { label: "Lugar", category: "turismo" };

const named = z.object({ name: z.string() }).nullable();
const category = z.object({ slug: z.string() });
const source = z.object({ name: z.string(), url: z.string().nullable() }).nullable();
const common = {
  slug: z.string(),
  summary: z.string(),
  verification: z.enum(["unverified", "verified", "official"]),
  source_url: z.string().nullable(),
  updated_at: z.string(),
  district: named,
  source,
};

function toSource(row: { source: z.infer<typeof source>; source_url: string | null }) {
  const url = row.source_url ?? row.source?.url ?? null;
  // Una fuente aún sin habilitar no da su nombre: el registro de salud lo lleva escrito.
  const known = url?.includes("renipress") ? "RENIPRESS, SUSALUD" : undefined;
  const name = row.source?.name ?? known ?? (url ? new URL(url).hostname : "NexoCiudad");
  return { name, url };
}

function facts(
  ...items: [label: string, value: string | null | undefined, href?: string | undefined][]
) {
  return items.flatMap(([label, value, href]): Fact[] =>
    value ? [{ label, value, ...(href ? { href } : {}) }] : [],
  );
}

const coordinates = { latitude: z.number().nullable(), longitude: z.number().nullable() };

function toPoint(row: { latitude: number | null; longitude: number | null } | null) {
  return row && row.latitude !== null && row.longitude !== null
    ? ([row.latitude, row.longitude] satisfies Coordinates)
    : null;
}

/** Dato «Punto en el mapa», con enlace. Vacío si no hay punto. */
function pointFacts(point: Coordinates | null): Fact[] {
  if (!point) return [];
  const [latitude, longitude] = point;
  const href = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=18/${latitude}/${longitude}`;
  return [{ label: "Punto en el mapa", value: "Abrir en OpenStreetMap", href }];
}

/** Lugar enlazado a un evento o servicio. Si no está publicado, la base devuelve null. */
const venue = z
  .object({ name: z.string(), address: z.string().nullable(), ...coordinates })
  .nullable();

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

const text = z.string().nullish().default(null);
const publication = z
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
    work_type: text,
    work_state: z
      .enum(Object.keys(workStates) as [keyof typeof workStates])
      .nullish()
      .default(null),
    investment_code: text,
    executing_unit: text,
    work_site: text,
    due_on: text,
    amount: z.number().nullish().default(null),
    amount_kind: text,
    contractor: text,
    progress: z.number().nullish().default(null),
    progress_on: text,
    beneficiaries: text,
    documents: z.array(z.string()).nullish().default(null),
    alert_type: text,
    // Escritos aquí: `alerts.ts` puede no haber terminado de cargar cuando se crea este esquema.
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
    const gallery = row.media.flatMap((part): TourismPhoto[] =>
      part.kind === "image" && part.author && part.license && part.alt_text
        ? [
            {
              url: part.url,
              alt: part.alt_text,
              author: part.author,
              license: part.license,
              licenseUrl: part.license_url,
              sourceUrl: part.source_url,
            },
          ]
        : [],
    );
    const videos = row.media.flatMap((part): TourismVideo[] =>
      part.kind === "video" && part.youtube_id && part.author
        ? [
            {
              id: part.youtube_id,
              title: part.title,
              channel: part.author,
              official: part.is_official,
            },
          ]
        : [],
    );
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
    const work: WorkInfo | undefined = row.work_type
      ? {
          type: row.work_type,
          state: row.work_state,
          code: row.investment_code,
          institution: row.institution,
          unit: row.executing_unit,
          site: row.work_site,
          area: row.affected_area,
          startsAt: row.occurred_at,
          dueOn: row.due_on,
          amount:
            row.amount === null
              ? null
              : { value: row.amount, label: amountKinds[row.amount_kind ?? ""] ?? "Monto" },
          contractor: row.contractor,
          progress:
            row.progress === null || row.progress_on === null
              ? null
              : { value: row.progress, on: row.progress_on },
          beneficiaries: row.beneficiaries,
          documents: readDocuments(row.documents),
          checkedAt: row.checked_at,
        }
      : undefined;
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

const event = z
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
      until: row.ends_at ?? new Date(Date.parse(row.starts_at) + 86_400_000).toISOString(),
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

const phoneHref = (phone: string | null) =>
  phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : undefined;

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

const service = serviceRow.transform((row): CityItem => {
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

const SUMMARY_LENGTH = 200;

const optionalText = z.string().nullish().default(null);
const media = z.object({
  kind: z.enum(["image", "video"]),
  url: z.string().url(),
  youtube_id: z.string().nullable(),
  title: z.string(),
  alt_text: z.string().nullable(),
  author: z.string().nullable(),
  license: z.string().nullable(),
  license_url: z.string().nullable(),
  source_url: z.string().nullable(),
  is_official: z.boolean(),
});
const tourismFields = {
  topics: z.array(z.string()).default([]),
  locality: optionalText,
  how_to_get_there: optionalText,
  safety_notes: optionalText,
  visit_duration: optionalText,
  difficulty: optionalText,
  best_season: optionalText,
  opening_hours: optionalText,
  fees: optionalText,
  practical_source_url: optionalText,
  practical_checked_on: optionalText,
  official_url: optionalText,
  location_verified_on: optionalText,
  verified_on: optionalText,
  featured_position: z.number().nullish().default(null),
  media: z.array(media).default([]),
  references: z
    .array(
      z.object({
        title: z.string(),
        url: z.string().url(),
        is_official: z.boolean(),
        checked_on: z.string(),
      }),
    )
    .default([]),
};
const placeDistrict = z
  .object({
    name: z.string(),
    slug: z.string().optional(),
    province: z.object({ slug: z.string(), name: z.string() }).nullish(),
  })
  .nullable();
type TourismRow = z.output<z.ZodObject<typeof tourismFields>>;

/** Una foto sin autoría o licencia no se muestra, aunque llegara aprobada. */
const toPhotos = (rows: z.output<typeof media>[]) =>
  rows.flatMap((item): TourismPhoto[] =>
    item.kind === "image" && item.author && item.license && item.alt_text
      ? [
          {
            url: item.url,
            alt: item.alt_text,
            author: item.author,
            license: item.license,
            licenseUrl: item.license_url,
            sourceUrl: item.source_url,
          },
        ]
      : [],
  );

function toTourism(row: TourismRow, district: z.output<typeof placeDistrict>): TourismInfo {
  const photos = toPhotos(row.media);
  const videos = row.media.flatMap((item): TourismVideo[] =>
    item.kind === "video" && item.youtube_id && item.author
      ? [
          {
            id: item.youtube_id,
            title: item.title,
            channel: item.author,
            official: item.is_official,
          },
        ]
      : [],
  );
  return {
    province: district?.province ?? null,
    districtSlug: district?.slug ?? null,
    locality: row.locality,
    topics: row.topics,
    image: photos[0] ?? null,
    featured: row.featured_position,
    verifiedOn: row.verified_on,
    officialUrl: row.official_url,
    howToGetThere: row.how_to_get_there,
    safety: row.safety_notes,
    practical: {
      facts: [
        { label: "Horario", value: row.opening_hours },
        { label: "Tarifa", value: row.fees },
        { label: "Tiempo de visita", value: row.visit_duration },
        { label: "Dificultad", value: row.difficulty },
        { label: "Mejor temporada", value: row.best_season },
      ],
      sourceUrl: row.practical_source_url,
      checkedOn: row.practical_checked_on,
    },
    photos,
    videos,
    sources: row.references.map((item) => ({
      title: item.title,
      url: item.url,
      official: item.is_official,
      checkedOn: item.checked_on,
    })),
  };
}

const promotion = z
  .object({
    tier: z.enum(["featured", "campaign"]),
    label: z.string(),
    offer: z.string().nullable(),
    details: z.string().nullable(),
    starts_on: z.string(),
    ends_on: z.string(),
    on_home: z.boolean(),
    position: z.number().nullable(),
  })
  .transform((row): Promotion => ({
    tier: row.tier,
    label: promotionLabels[row.label] ?? "Anuncio patrocinado",
    offer: row.offer,
    details: row.details,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    onHome: row.on_home,
    position: row.position,
  }));

const place = z
  .object({
    ...common,
    ...tourismFields,
    district: placeDistrict,
    summary: z.string().nullish(),
    name: z.string(),
    description: z.string(),
    place_type: z.string(),
    address: z.string().nullable(),
    ...coordinates,
    published_at: z.string(),
    facility_type: optionalText,
    facility_category: optionalText,
    operator: optionalText,
    phone: optionalText,
    services: z.array(z.string()).default([]),
    institution_type: optionalText,
    email: optionalText,
    business_type: optionalText,
    business_mode: optionalText,
    whatsapp: optionalText,
    social_url: optionalText,
    verified_via: optionalText,
    transport_kind: optionalText,
    education_kind: optionalText,
    promotions: z.array(promotion).default([]),
  })
  .transform((row): CityItem => {
    const isHealth = row.place_type === "health";
    const isInstitution = row.place_type === "institution";
    const isBusiness = row.place_type === "commerce";
    const type = isHealth
      ? { label: facilityNames[row.facility_type ?? ""] ?? "Salud", category: "salud" }
      : isInstitution
        ? {
            label: institutionNames[row.institution_type ?? ""] ?? "Institución",
            category: "tramites",
          }
        : isBusiness
          ? { label: businessTypes[row.business_type ?? ""] ?? "Comercio", category: "comercio" }
          : row.place_type === "transport"
            ? { label: terminalKinds[row.transport_kind ?? ""] ?? "Transporte", category: TRAFFIC }
            : row.education_kind
              ? { label: schoolKinds[row.education_kind] ?? "Educación", category: EDUCATION }
              : (placeTypes[row.place_type] ?? otherPlace);
    const school: SchoolInfo | undefined = row.education_kind
      ? {
          kind: row.education_kind,
          address: row.address,
          hours: row.opening_hours,
          phone: row.phone,
          phoneHref: phoneHref(row.phone),
          officialUrl: row.official_url,
          verifiedOn: row.verified_on,
          image: toPhotos(row.media)[0] ?? null,
        }
      : undefined;
    const terminal: TerminalInfo | undefined =
      row.place_type === "transport"
        ? {
            kind: row.transport_kind ?? "punto",
            operator: row.operator,
            address: row.address,
            hours: row.opening_hours,
            phone: row.phone,
            phoneHref: phoneHref(row.phone),
            verifiedOn: row.verified_on,
          }
        : undefined;
    const business: BusinessInfo | undefined = isBusiness
      ? {
          type: row.business_type ?? "",
          mode: row.business_mode ?? "local",
          districtSlug: row.district?.slug ?? null,
          address: row.address,
          hours: row.opening_hours,
          phone: row.phone,
          phoneHref: phoneHref(row.phone),
          whatsapp: row.whatsapp,
          socialUrl: row.social_url,
          website: row.official_url,
          verifiedOn: row.verified_on,
          image: toPhotos(row.media)[0] ?? null,
          promotions: row.promotions,
        }
      : undefined;
    const institution: InstitutionInfo | undefined = isInstitution
      ? {
          type: row.institution_type ?? "otro",
          responsible: row.operator,
          districtSlug: row.district?.slug ?? null,
          address: row.address,
          hours: row.opening_hours,
          phone: row.phone,
          phoneHref: phoneHref(row.phone),
          email: row.email,
          officialUrl: row.official_url,
          services: row.services,
          verifiedOn: row.verified_on,
          featured: row.featured_position,
          image: toPhotos(row.media)[0] ?? null,
        }
      : undefined;
    const facility: FacilityInfo | undefined = isHealth
      ? {
          type: row.facility_type ?? "",
          category: row.facility_category,
          operator: row.operator,
          province: row.district?.province?.name ?? null,
          districtSlug: row.district?.slug ?? null,
          address: row.address,
          phone: row.phone,
          phoneHref: phoneHref(row.phone),
          officialUrl: row.official_url,
          hours: row.opening_hours,
          services: row.services,
          verifiedOn: row.verified_on,
          image: toPhotos(row.media)[0] ?? null,
        }
      : undefined;
    const tourism = row.topics.length > 0 ? toTourism(row, row.district) : undefined;
    // Un punto turístico, de salud, de una institución o de un comercio sin comprobar no llega al mapa.
    const point =
      (tourism || facility || institution || business || terminal || school) &&
      !row.location_verified_on
        ? null
        : toPoint(row);
    const text = row.description.trim();
    const long = text.length > SUMMARY_LENGTH;
    const short = long
      ? `${text.slice(0, SUMMARY_LENGTH).replace(/\s+\S*$/, "")}…`
      : text || row.address || type.label;
    return {
      type: "place",
      ref: row.slug,
      category: type.category,
      title: row.name,
      summary: row.summary ?? short,
      district: row.district?.name ?? null,
      kind: type.label,
      // Una ficha turística solo se aprueba con fecha de verificación.
      tag: verificationLabels[
        (tourism?.verifiedOn || business?.verifiedOn) && row.verification === "unverified"
          ? "verified"
          : row.verification
      ],
      source: business
        ? { name: verifiedViaNames[row.verified_via ?? ""] ?? "NexoCiudad", url: row.source_url }
        : toSource(row),
      date: row.published_at,
      dateLabel: formatDay(toLimaDay(row.published_at)),
      updated: formatMoment(row.updated_at),
      until: null,
      status: row.address ?? type.label,
      days: null,
      facts: [
        ...facts(
          [
            "Provincia",
            tourism?.province?.name ??
              facility?.province ??
              (institution && row.district?.province?.name),
          ],
          ["Centro poblado", row.locality],
          // La ficha de una institución o un comercio ya trae su dirección y su mapa.
          ["Dirección", institution || business || terminal || school ? null : row.address],
        ),
        ...(institution || business || terminal || school ? [] : pointFacts(point)),
      ],
      point,
      body: long || row.summary ? text : "",
      ...(tourism && { tourism }),
      ...(facility && { facility }),
      ...(institution && { institution }),
      ...(business && { business }),
      ...(terminal && { terminal }),
      ...(school && { school }),
    };
  });

const closure = z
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

const DAY = 86_400_000;

/** El resumen lo escribe el equipo: el texto original y el contacto no salen de la base. */
const community = z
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

const shared =
  "slug,summary,verification,source_url,updated_at,district:districts(name),source:sources(name,url)";
const venueFields = "place:places(name,address,latitude,longitude)";
const agendaFields =
  "event_type,confirmation,change_note,start_point,end_point,route_stops,start_latitude,start_longitude,end_latitude,end_longitude,route_path,location_verified_on,image_url,image_alt,image_credit,video_url,public_contact,verified_on,health_theme,audience,requirements,schedule_note";
const mediaFields =
  "media:place_media(kind,url,youtube_id,title,alt_text,author,license,license_url,source_url,is_official)";
const newsMediaFields = mediaFields.replace("place_media", "cultural_media");
const placeDistrictFields = "districts(name,slug,province:provinces(slug,name))";
const tables = {
  publication: {
    path: "publications",
    select: `${shared},title,kind,published_at,expires_at,verified_on,latitude,longitude,location_verified_on,tags,category:categories(slug),status,origin,byline,edited_at,featured_position,occurred_at,incident_type,road_state,road_scope,road_name,cause,detour,route_path,power_type,power_state,institution,affected_area,restores_at,advice,checked_at,work_type,work_state,investment_code,executing_unit,work_site,due_on,amount,amount_kind,contractor,progress,progress_on,beneficiaries,documents,alert_type,alert_level,level_basis,alert_state,issued_at,close_condition,closed_at,${newsMediaFields}`,
    body: ",body,consulted_on,update_note,correction_note,corrected_at,seo_title,seo_description,place:places(slug,name),event:events!publications_event_id_fkey(slug,title,starts_at)",
    filter: {
      status: "eq.published",
      order: "published_at.desc",
      "media.status": "eq.approved",
      "media.order": "position,created_at",
    },
    schema: publication,
    key: "slug",
  },
  event: {
    path: "events",
    select: `${shared},title,starts_at,ends_at,all_day,venue_name,organizer,status,${agendaFields},${venueFields},category:categories(slug),group:cultural_groups(slug,name,summary,organizer)`,
    body: ",description,group_history:cultural_groups(history)",
    // Lo cancelado sigue a la vista, rotulado, hasta su fecha.
    filter: { status: "in.(published,cancelled)", order: "starts_at.asc" },
    schema: event,
    key: "slug",
  },
  service: {
    path: "services",
    select: `${shared},name,requirements,schedule,coverage,cost,phone,email,website_url,verified_on,published_at,procedure_topic,steps,audience,duration,modality,transport_type,operator,origin,destination,stops,authorization_ref,education_type,education_level,opens_at,closes_at,venue,place:places(slug,name,address,latitude,longitude,location_verified_on,district:districts(name,slug)),category:categories(slug)`,
    body: "",
    filter: { status: "eq.published", order: "name.asc" },
    schema: service,
    key: "slug",
  },
  place: {
    path: "places",
    // Las promociones llegan ya filtradas: la base solo entrega las aprobadas y vigentes.
    select: `${shared.replace("districts(name)", placeDistrictFields)},name,description,place_type,address,latitude,longitude,published_at,topics,locality,location_verified_on,verified_on,featured_position,institution_type,email,operator,phone,services,opening_hours,official_url,business_type,business_mode,whatsapp,social_url,verified_via,transport_kind,education_kind,promotions:business_promotions(tier,label,offer,details,starts_on,ends_on,on_home,position),${mediaFields}`,
    body: ",how_to_get_there,safety_notes,visit_duration,difficulty,best_season,fees,practical_source_url,practical_checked_on,facility_type,facility_category,references:place_sources(title,url,is_official,checked_on)",
    filter: {
      status: "eq.published",
      order: "name.asc",
      "media.status": "eq.approved",
      "media.order": "position,created_at",
    },
    schema: place,
    key: "slug",
  },
  closure: {
    path: "road_closures",
    select:
      "id,street,reason,latitude,longitude,starts_at,expires_at,updated_at,origin,district:districts(name),source:sources(name,url)",
    body: "",
    filter: { status: "eq.active", order: "starts_at.desc" },
    schema: closure,
    key: "id",
  },
  community: {
    path: "citizen_reports",
    select:
      "public_slug,public_title,public_summary,public_place,public_response,public_event_at,public_latitude,public_longitude,kind,status,published_at,resolved_at,public_updated_at,district:districts(name),category:categories(slug),topic:report_topics(slug,label)",
    body: "",
    filter: {
      status: "in.(published,in_progress,resolved)",
      published_at: "not.is.null",
      order: "published_at.desc",
    },
    schema: community,
    key: "public_slug",
  },
} as const;

function fetchItems(
  type: CityItemType,
  config: ReturnType<typeof getApiConfig>,
  ref?: string,
  extra: Record<string, string> = {},
) {
  const table = tables[type];
  const params = new URLSearchParams({
    select: ref === undefined ? table.select : table.select + table.body,
    ...table.filter,
    limit: ref !== undefined ? "1" : String(type === "place" ? PLACES_LIMIT : PAGE_SIZE),
    // Los listados solo muestran la primera foto.
    ...((type === "place" || type === "publication") && ref === undefined
      ? { "media.kind": "eq.image", "media.limit": "1" }
      : {}),
    ...(ref === undefined ? {} : { [table.key]: `eq.${ref}` }),
    ...extra,
  });
  const schema: z.ZodType<CityItem[], z.ZodTypeDef, unknown> = z.array(
    table.schema as z.ZodType<CityItem, z.ZodTypeDef, unknown>,
  );
  return request(requireConfig(config), `${table.path}?${params}`, schema);
}

/** Todo lo publicado y vigente: cierres, avisos, servicios y participaciones, eventos y lugares. */
export async function fetchCityContent(config = getApiConfig()): Promise<CityItem[]> {
  const [closures, publications, services, events, places, participations] = await Promise.all([
    fetchItems("closure", config),
    fetchItems("publication", config),
    fetchItems("service", config),
    fetchItems("event", config),
    // El directorio de salud son cientos de fichas: se pide aparte.
    fetchItems("place", config, undefined, { place_type: "neq.health" }),
    fetchItems("community", config),
  ]);
  return [
    ...closures,
    ...[...publications, ...services, ...participations].sort(
      (a, b) => Date.parse(b.date) - Date.parse(a.date),
    ),
    ...events,
    ...places,
  ];
}

const publicNews = "in.(published,needs_update)";

/** Un elemento con su texto completo, o `undefined` si no existe o ya no es público. */
export async function fetchCityItem(
  type: CityItemType,
  ref: string,
  config = getApiConfig(),
): Promise<CityItem | undefined> {
  if (type === "closure" && !z.string().uuid().safeParse(ref).success) return undefined;
  // El enlace a una noticia en actualización sigue funcionando.
  const extra = type === "publication" ? { status: publicNews } : {};
  const [item] = await fetchItems(type, config, ref, extra);
  return item;
}

/**
 * Noticias publicadas y las que se están actualizando. Van aparte del contenido general para que
 * lo desactualizado no llegue a la portada, el mapa ni el buscador.
 */
export function fetchNews(config = getApiConfig()): Promise<CityItem[]> {
  return fetchItems("publication", config, undefined, {
    status: publicNews,
    kind: "in.(editorial,community)",
    incident_type: "is.null",
    power_type: "is.null",
    work_type: "is.null",
    alert_type: "is.null",
    limit: "1000",
  });
}

/** Establecimientos de salud publicados. */
export function fetchFacilities(config = getApiConfig()): Promise<CityItem[]> {
  return fetchItems("place", config, undefined, {
    select: `${shared.replace("districts(name)", placeDistrictFields)},name,description,place_type,address,latitude,longitude,published_at,location_verified_on,verified_on,opening_hours,official_url,facility_type,facility_category,operator,phone,services,${mediaFields}`,
    place_type: "eq.health",
  });
}

export const cityContentQuery = queryOptions({
  queryKey: ["city-content"],
  queryFn: () => fetchCityContent(),
  staleTime: 30_000,
  // Un cierre que vence o se levanta desaparece sin recargar la página.
  refetchInterval: 2 * 60_000,
});

export type LoadedContent = { items: CityItem[]; loadedAt: number } | undefined;

/** Para los `loader`: si la base falla, la página se muestra igual y avisa del fallo. */
export async function loadCityContent(queryClient: QueryClient): Promise<LoadedContent> {
  try {
    const items = await queryClient.ensureQueryData(cityContentQuery);
    return { items, loadedAt: queryClient.getQueryState(["city-content"])?.dataUpdatedAt ?? 0 };
  } catch {
    return undefined;
  }
}

/** Lo que vale para toda la ciudad aparece en cualquier distrito. */
export function filterByDistrict(items: CityItem[], district: string) {
  return district === ALL_DISTRICTS
    ? items
    : // Una obra sin distrito confirmado está en un lugar concreto: no vale para toda la ciudad.
      items.filter((item) => item.district === district || (item.district === null && !item.work));
}

/** Los eventos salen en Eventos aunque tengan además otra categoría. */
export function filterByCategory(items: CityItem[], slug: string) {
  return items.filter(
    (item) => item.category === slug || (slug === "eventos" && item.type === "event"),
  );
}

/** Palabras que no ayudan a encontrar nada: «¿qué está pasando en Amarilis?» busca «amarilis». */
const fillers = new Set(
  (
    "a al algo con cual cuando cuanto de del donde el en es esta estan este esto hay hoy la las lo los " +
    "mas me mi o para pasa pasando paso por que se si sin su sus tu un una y ya"
  ).split(" "),
);
const toWords = (text: string) =>
  normalizeText(text)
    .split(/[^a-z0-9ñ]+/)
    .filter(Boolean);

/** Lo que de verdad se busca, en singular: «hospitales» también encuentra «hospital». */
export const searchWords = (query: string) =>
  toWords(query)
    .filter((word) => !fillers.has(word))
    .map((word) => (word.length > 4 ? word.replace(/([lnrdj])es$|s$/, "$1") : word));

/** Deben estar todas las palabras, en cualquier orden. Primero, lo que las tiene en el título. */
export function searchItems(items: CityItem[], query: string, categories: CityCategory[]) {
  const words = searchWords(query);
  if (!words.length) return [];
  const missing = (text: string) => {
    const known = ` ${toWords(text).join(" ")}`;
    return words.filter((word) => !known.includes(` ${word}`)).length;
  };
  return items
    .filter(
      (item) =>
        !missing(
          [
            item.title,
            item.summary,
            item.district ?? (item.alert ? "" : "toda la ciudad"),
            item.kind,
            item.procedure?.institution?.name,
            item.traffic?.road,
            item.power?.area,
            item.work?.site,
            item.work?.area,
            item.work?.institution,
            item.alert?.area,
            item.alert?.institution,
            item.alert && alertTypes[item.alert.type],
            item.transit?.operator,
            item.education?.institution,
            item.tourism?.province?.name,
            item.tourism?.locality,
            ...(item.tourism?.topics ?? []).map((topic) => topicNames[topic]),
            categories.find(({ slug }) => slug === item.category)?.title,
          ].join(" "),
        ),
    )
    .map((item) => ({ item, rank: missing(item.title) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ item }) => item);
}
