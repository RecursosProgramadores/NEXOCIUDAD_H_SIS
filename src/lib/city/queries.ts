// Qué se pide a la base y cuándo. La base decide qué es público (publicado y vigente); aquí se pide
// además el estado de forma explícita. Nunca se rellena con ejemplos.
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { workColumns } from "@/domains/works/data";
import type { CityItem, CityItemType } from "@/lib/city-item";
import { getApiConfig, request, requireConfig } from "@/lib/nexociudad-api";
import { closure } from "./closure";
import { community } from "./community";
import { event } from "./event";
import { place } from "./place";
import { publication } from "./publication";
import { service } from "./service";

const PAGE_SIZE = 200;
/** Los lugares no caducan: se acumulan mucho más que el resto. */
const PLACES_LIMIT = 1000;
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
    select: `${shared},title,kind,published_at,expires_at,verified_on,latitude,longitude,location_verified_on,tags,category:categories(slug),status,origin,byline,edited_at,featured_position,occurred_at,incident_type,road_state,road_scope,road_name,cause,detour,route_path,power_type,power_state,institution,affected_area,restores_at,advice,checked_at,${workColumns},documents,alert_type,alert_level,level_basis,alert_state,issued_at,close_condition,closed_at,${newsMediaFields}`,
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
