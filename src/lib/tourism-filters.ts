import { z } from "zod";

import type { CityItem, TourismInfo } from "@/lib/city-content";
import { normalizeText } from "@/lib/nexociudad-data";
import { topicNames } from "@/lib/tourism";

type Place = CityItem & { tourism: TourismInfo };

const slug = z
  .string()
  .regex(/^[a-z0-9-]{1,80}$/)
  .optional()
  .catch(undefined);

/** Filtros de la página de turismo, que van en la dirección para poder compartirlos. */
export const tourismSearchSchema = z.object({ provincia: slug, distrito: slug, tema: slug });
/** Solo en Trámites. */
export const institutionSearchSchema = z.object({ institucion: slug });
export type TourismFilters = z.output<typeof tourismSearchSchema>;

type Option = { value: string; label: string };

const unique = (options: Option[]) =>
  [...new Map(options.map((option) => [option.value, option])).values()].sort((a, b) =>
    a.label.localeCompare(b.label, "es"),
  );

/** Solo provincias, distritos y categorías con lugares publicados. */
export function tourismOptions(places: Place[], province: string | undefined) {
  return {
    provinces: unique(
      places.flatMap(({ tourism }) =>
        tourism.province ? [{ value: tourism.province.slug, label: tourism.province.name }] : [],
      ),
    ),
    districts: unique(
      places
        .filter(({ tourism }) => !province || tourism.province?.slug === province)
        .flatMap(({ tourism, district }) =>
          tourism.districtSlug && district
            ? [{ value: tourism.districtSlug, label: district }]
            : [],
        ),
    ),
    topics: unique(
      places.flatMap(({ tourism }) =>
        tourism.topics.map((topic) => ({ value: topic, label: topicNames[topic] ?? topic })),
      ),
    ),
  };
}

export function filterTourism<T extends Place>(
  places: T[],
  { provincia, distrito, tema }: TourismFilters,
  query = "",
): T[] {
  const term = normalizeText(query);
  return places.filter(
    ({ tourism, title, summary, district }) =>
      (!provincia || tourism.province?.slug === provincia) &&
      (!distrito || tourism.districtSlug === distrito) &&
      (!tema || tourism.topics.includes(tema)) &&
      (!term ||
        normalizeText(
          [title, summary, district, tourism.province?.name, tourism.locality].join(" "),
        ).includes(term)),
  );
}
