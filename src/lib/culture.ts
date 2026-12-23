// Eventos y cultura: fichas editoriales (festividades, danzas, cuadrillas…) que el equipo publica.
// Las fechas concretas son actividades de la Agenda enlazadas a la ficha: una sola fuente de verdad.
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { z } from "zod";

import type { AgendaItem } from "@/lib/agenda";
import { formatDay, formatMoment } from "@/lib/calendar";
import type { TourismPhoto, TourismVideo } from "@/lib/city-content";
import { ALL_DISTRICTS } from "@/lib/district-choice";
import type { Coordinates } from "@/lib/map-config";
import { getApiConfig, request, requireConfig } from "@/lib/nexociudad-api";
import { normalizeText } from "@/lib/nexociudad-data";

export const cultureTypeLabels: Record<string, string> = {
  festividad: "Festividad",
  cuadrilla: "Cuadrilla",
  danza: "Danza",
  feria: "Feria",
  concierto: "Concierto",
  exposicion: "Exposición",
  tradicion: "Tradición",
  historia: "Historia cultural",
  organizacion: "Organización local",
  banda: "Banda",
  otro: "Cultura",
};

export type CultureStatus =
  "confirmed" | "pending_confirmation" | "changed" | "cancelled" | "finished";

export type CultureItem = {
  slug: string;
  name: string;
  type: string;
  summary: string;
  /** Vacío en los listados: solo se descarga en la ficha. */
  history: string;
  organizer: string | null;
  publicContact: string | null;
  neighborhood: string | null;
  district: string | null;
  periodLabel: string | null;
  christmas: boolean;
  featured: number | null;
  /** Cofradía o cuadrilla de la Ruta de los Negritos. */
  negritos: boolean;
  altName: string | null;
  brotherhood: string | null;
  tradition: string | null;
  /** Solo existe con autorización expresa: la base lo exige. */
  responsible: string | null;
  socials: string[];
  consultedOn: string | null;
  status: CultureStatus;
  changeNote: string | null;
  image: TourismPhoto | null;
  place: { name: string; address: string | null; point: Coordinates | null } | null;
  /** Vacíos en los listados. */
  gallery: TourismPhoto[];
  videos: TourismVideo[];
  externalVideo: string | null;
  source: { name: string; url: string | null };
  updated: string;
  verifiedOn: string | null;
};

const media = z.object({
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

const row = z
  .object({
    slug: z.string(),
    name: z.string(),
    group_type: z.string(),
    summary: z.string(),
    history: z.string().default(""),
    organizer: z.string().nullable(),
    public_contact: z.string().nullable(),
    neighborhood: z.string().nullable(),
    period_label: z.string().nullable(),
    is_christmas: z.boolean(),
    featured_position: z.number().nullable(),
    is_negritos: z.boolean().default(false),
    alt_name: z.string().nullable().default(null),
    brotherhood: z.string().nullable().default(null),
    tradition: z.string().nullable().default(null),
    responsible_name: z.string().nullable().default(null),
    social_urls: z.array(z.string()).default([]),
    consulted_on: z.string().nullable().default(null),
    confirmation: z.enum(["confirmed", "pending_confirmation", "changed", "cancelled", "finished"]),
    change_note: z.string().nullable(),
    image_url: z.string().nullable(),
    image_alt: z.string().nullable(),
    image_credit: z.string().nullable(),
    image_license: z.string().nullable(),
    image_source_url: z.string().nullable(),
    video_url: z.string().nullable(),
    source_url: z.string().nullable(),
    verified_on: z.string().nullable(),
    updated_at: z.string(),
    district: z.object({ name: z.string() }).nullable(),
    source: z.object({ name: z.string(), url: z.string().nullable() }).nullable(),
    place: z
      .object({
        name: z.string(),
        address: z.string().nullable(),
        latitude: z.number().nullable(),
        longitude: z.number().nullable(),
      })
      .nullable(),
    media: z.array(media).default([]),
  })
  .transform((item): CultureItem => {
    const url = item.source_url ?? item.source?.url ?? null;
    const gallery = item.media.flatMap((part): TourismPhoto[] =>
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
    const videos = item.media.flatMap((part): TourismVideo[] =>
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
    return {
      slug: item.slug,
      name: item.name,
      type: item.group_type,
      summary: item.summary,
      history: item.history,
      organizer: item.organizer,
      publicContact: item.public_contact,
      neighborhood: item.neighborhood,
      district: item.district?.name ?? null,
      periodLabel: item.period_label,
      christmas: item.is_christmas,
      featured: item.featured_position,
      negritos: item.is_negritos,
      altName: item.alt_name,
      brotherhood: item.brotherhood,
      tradition: item.tradition,
      responsible: item.responsible_name,
      socials: item.social_urls,
      consultedOn: item.consulted_on,
      status: item.confirmation,
      changeNote: item.change_note,
      // La base exige descripción, crédito, licencia y origen para publicar una imagen.
      image:
        item.image_url && item.image_alt && item.image_credit && item.image_license
          ? {
              url: item.image_url,
              alt: item.image_alt,
              author: item.image_credit,
              license: item.image_license,
              licenseUrl: null,
              sourceUrl: item.image_source_url,
            }
          : (gallery[0] ?? null),
      place: item.place && {
        name: item.place.name,
        address: item.place.address,
        point:
          item.place.latitude !== null && item.place.longitude !== null
            ? [item.place.latitude, item.place.longitude]
            : null,
      },
      gallery,
      videos,
      externalVideo: item.video_url,
      source: { name: item.source?.name ?? (url ? new URL(url).hostname : "NexoCiudad"), url },
      updated: formatMoment(item.updated_at),
      verifiedOn: item.verified_on,
    };
  });

const listFields =
  "slug,name,group_type,summary,organizer,public_contact,neighborhood,period_label,is_christmas,featured_position,is_negritos,alt_name,brotherhood,tradition,responsible_name,social_urls,consulted_on,confirmation,change_note,image_url,image_alt,image_credit,image_license,image_source_url,video_url,source_url,verified_on,updated_at,district:districts(name),source:sources(name,url),place:places(name,address,latitude,longitude)";
const mediaFields =
  "media:cultural_media(kind,url,youtube_id,title,alt_text,author,license,license_url,source_url,is_official)";
const detailFields = `${listFields},history,${mediaFields}`;

export async function fetchCulture(config = getApiConfig()): Promise<CultureItem[]> {
  const params = new URLSearchParams({
    // La primera foto aprobada sirve de portada cuando la ficha no tiene una principal.
    select: `${listFields},${mediaFields}`,
    status: "eq.published",
    "media.status": "eq.approved",
    "media.kind": "eq.image",
    "media.order": "position,created_at",
    "media.limit": "1",
    order: "featured_position.asc.nullslast,name.asc",
    limit: "300",
  });
  return request(requireConfig(config), `cultural_groups?${params}`, z.array(row));
}

/** Una ficha con su historia y su galería, o `undefined` si no está publicada. */
export async function fetchCultureItem(
  slug: string,
  config = getApiConfig(),
): Promise<CultureItem | undefined> {
  const params = new URLSearchParams({
    select: detailFields,
    status: "eq.published",
    slug: `eq.${slug}`,
    "media.status": "eq.approved",
    "media.order": "position,created_at",
    limit: "1",
  });
  const [item] = await request(requireConfig(config), `cultural_groups?${params}`, z.array(row));
  return item;
}

export const cultureQuery = queryOptions({
  queryKey: ["culture"],
  queryFn: () => fetchCulture(),
  staleTime: 60_000,
});

export type LoadedCulture = { items: CultureItem[]; loadedAt: number } | undefined;

/** Para los `loader`: si la base falla, la página se muestra igual y avisa del fallo. */
export async function loadCulture(queryClient: QueryClient): Promise<LoadedCulture> {
  try {
    const items = await queryClient.ensureQueryData(cultureQuery);
    return { items, loadedAt: queryClient.getQueryState(["culture"])?.dataUpdatedAt ?? 0 };
  } catch {
    return undefined;
  }
}

/** Fechas de la Agenda enlazadas a una ficha, en orden. */
export const activitiesFor = (activities: AgendaItem[], slug: string) =>
  activities.filter((item) => item.agenda?.group?.slug === slug);

/** El periodo que escribió el equipo o, si no, el de sus fechas en la Agenda. */
export function periodFor(item: CultureItem, activities: AgendaItem[]): string | null {
  if (item.periodLabel) return item.periodLabel;
  const first = activities[0]?.days.first;
  const last = activities.at(-1)?.days.last;
  if (!first || !last) return null;
  return first === last ? formatDay(first) : `${formatDay(first)} al ${formatDay(last)}`;
}

export type CultureFilters = { q: string; type: string; district: string };
export const emptyCultureFilters: CultureFilters = { q: "", type: "", district: ALL_DISTRICTS };

export function filterCulture(items: CultureItem[], filters: CultureFilters) {
  const term = normalizeText(filters.q.trim());
  return items.filter((item) => {
    if (filters.type && item.type !== filters.type) return false;
    if (filters.district !== ALL_DISTRICTS && item.district !== null) {
      if (item.district !== filters.district) return false;
    }
    if (!term) return true;
    return normalizeText(
      [
        item.name,
        item.altName,
        item.brotherhood,
        item.summary,
        item.organizer,
        item.neighborhood,
        item.district,
      ].join(" "),
    ).includes(term);
  });
}

/** Aviso obligatorio en la ruta y en cada una de sus fichas. */
export const NEGRITOS_NOTICE =
  "Información cultural recopilada de fuentes públicas y pendiente de confirmación por cada organización.";

/** Resolución que declara la danza Patrimonio Cultural de la Nación. */
export const NEGRITOS_HERITAGE_URL = "https://busquedas.elperuano.pe/dispositivo/NL/1970405-1";

export const NO_DISTRICT = "sin-distrito";

/** Quién confirmó los datos. No es la fecha: esa la dan las actividades de la Agenda. */
export const organizationStatus = (item: CultureItem) =>
  item.status === "pending_confirmation"
    ? { label: "Pendiente de confirmación", confirmed: false }
    : { label: "Confirmada por la organización", confirmed: true };

/** A diferencia del filtro general, una ficha sin distrito no cuenta como «toda la ciudad». */
export function filterRoute(items: CultureItem[], filters: { q: string; district: string }) {
  return filterCulture(items, { q: filters.q, type: "", district: ALL_DISTRICTS }).filter(
    (item) => filters.district === "" || (item.district ?? NO_DISTRICT) === filters.district,
  );
}

const networks: [RegExp, string][] = [
  [/(^|\.)(facebook\.com|fb\.com)$/, "Facebook"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"],
];

export function networkName(url: string) {
  const host = new URL(url).hostname;
  return networks.find(([pattern]) => pattern.test(host))?.[1] ?? host.replace(/^www\./, "");
}
