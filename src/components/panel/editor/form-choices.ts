// De dónde salen las opciones de los desplegables.
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { newsTopics } from "@/lib/news";
import {
  contentTypes,
  eventOptionsQuery,
  groupOptionsQuery,
  placeOptionsQuery,
  sourceOptionsQuery,
  type ContentDetail,
  type ContentField,
  type ContentType,
} from "@/lib/panel/content";
import { reportOptionsQuery } from "@/lib/panel/news";
import { catalogsQuery } from "@/lib/panel/reports";
import { territoryQuery } from "@/lib/panel/tourism";

/** Añade el valor guardado si no está en la lista: guardar no debe borrarlo. */
function withCurrent(options: [string, string][], current: unknown): [string, string][] {
  return typeof current === "string" && !options.some(([id]) => id === current)
    ? [[current, "Reporte ya vinculado"], ...options]
    : options;
}

type Choices = Partial<Record<ContentField["kind"], [string, string][]>>;
type FormChoices =
  | { choices: Choices; failed?: undefined }
  | { choices?: undefined; failed: UseQueryResult<unknown[]> | undefined };

/** Opciones de los desplegables. Sin `choices`, o aún cargan o falló la consulta de `failed`. */
export function useFormChoices(type: ContentType, row?: ContentDetail): FormChoices {
  const catalogs = useQuery(catalogsQuery);
  const sources = useQuery(sourceOptionsQuery);
  const needsPlaces = (contentTypes[type].fields as readonly ContentField[]).some(
    (field) => field.kind === "place",
  );
  const places = useQuery({ ...placeOptionsQuery, enabled: needsPlaces });
  const isNews = type === "publications";
  const events = useQuery({ ...eventOptionsQuery, enabled: isNews });
  // No todos los roles leen los reportes: si falla, el campo conserva lo que ya tenía.
  const reports = useQuery({ ...reportOptionsQuery, enabled: isNews });
  const needsGroups = type === "events";
  const groups = useQuery({ ...groupOptionsQuery, enabled: needsGroups });
  // Un lugar o una cuadrilla puede estar en cualquier distrito del departamento; el resto, solo en los de cobertura.
  const isPlace = [
    "places",
    "tourism",
    "groups",
    "campaigns",
    "facilities",
    "institutions",
    "businesses",
    "incidents",
    "power",
    "works",
    "alerts",
    "terminals",
    "opportunities",
    "schools",
  ].includes(type);
  const territory = useQuery({ ...territoryQuery, enabled: isPlace });

  // Los desplegables necesitan sus opciones antes de fijar el valor inicial.
  if (
    !catalogs.data ||
    !sources.data ||
    (needsPlaces && !places.data) ||
    (needsGroups && !groups.data) ||
    (isNews && (!events.data || reports.isPending)) ||
    (isPlace && !territory.data)
  ) {
    const failed = [catalogs, sources, places, groups, events, territory].find(
      (query) => query.error,
    ) as typeof sources | undefined;
    return { failed };
  }

  const choices: Choices = {
    category: catalogs.data.categories.map((item) => {
      const topic = isNews ? newsTopics[item.slug] : undefined;
      return [
        item.id,
        topic && topic !== item.short_title ? `${topic} (${item.short_title})` : item.short_title,
      ];
    }),
    event: (events.data ?? []).map((item) => [
      item.id,
      item.status === "published" ? item.title : `${item.title} (sin publicar)`,
    ]),
    report: withCurrent(reports.data ?? [], row?.["report_id"]),
    district: isPlace
      ? (territory.data ?? []).flatMap((province) =>
          province.districts.map((item): [string, string] => [
            item.id,
            `${province.name} · ${item.name}`,
          ]),
        )
      : catalogs.data.districts.map((item) => [item.id, item.name]),
    source: sources.data.map((item) => [item.id, item.name]),
    group: (groups.data ?? []).map((item) => [
      item.id,
      item.status === "published" ? item.name : `${item.name} (sin publicar)`,
    ]),
    place: (places.data ?? [])
      .filter(
        (item) =>
          (type !== "procedures" || item.place_type === "institution") &&
          (type !== "opportunities" || ["education", "institution"].includes(item.place_type)) &&
          (type !== "promotions" || item.place_type === "commerce"),
      )
      .map((item) => [
        item.id,
        item.status === "published" ? item.name : `${item.name} (sin publicar)`,
      ]),
  };
  return { choices };
}
