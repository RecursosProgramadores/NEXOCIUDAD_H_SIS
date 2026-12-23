// Buscar y filtrar lo que ya se cargó. No consulta la base.
import { alertTypes } from "@/lib/alerts";
import type { CityItem } from "@/lib/city-item";
import { ALL_DISTRICTS } from "@/lib/district-choice";
import { normalizeText, type CityCategory } from "@/lib/nexociudad-data";
import { topicNames } from "@/lib/tourism";
import { steadyOrder } from "./steady-order";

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

/**
 * Deben estar todas las palabras, en cualquier orden. Primero, lo que las tiene en el título; después,
 * el orden de siempre. Lo que empata también en eso queda fijo con `steadyOrder`.
 */
export function searchItems(items: CityItem[], query: string, categories: CityCategory[]) {
  const words = searchWords(query);
  if (!words.length) return [];
  const missing = (text: string) => {
    const known = ` ${toWords(text).join(" ")}`;
    return words.filter((word) => !known.includes(` ${word}`)).length;
  };
  return steadyOrder(items)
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
