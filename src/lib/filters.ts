// Lo que comparten los filtros de Alertas, Obras, Electricidad y Educación.
import { toLimaDay } from "@/lib/lima-time";
import { normalizeText } from "@/lib/nexociudad-data";

/** Un nombre tal como va en la dirección: «Santa María del Valle» es `santa-maria-del-valle`. */
export const districtSlug = (name: string) => normalizeText(name).replace(/\s+/g, "-");

/** Deben estar todas las palabras buscadas, en cualquier orden y sin importar las tildes. */
export function hasWords(parts: (string | null | undefined)[], query: string) {
  const text = normalizeText(parts.filter(Boolean).join(" "));
  return normalizeText(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
}

/** Un valor de la dirección que ya no existe no deja la página vacía: se ignora. */
export const knownValue = <T extends string | number>(
  value: T | undefined,
  options: Iterable<T>,
) => (value && [...options].includes(value) ? value : undefined);

/** Nombres sin repetir, cada uno con el que lleva en la dirección. */
export const namesBySlug = (names: (string | null)[]) =>
  new Map(names.flatMap((name) => (name ? [[districtSlug(name), name] as const] : [])));

/** Los distritos del catálogo y los que solo aparecen en el contenido. */
export function zonesOf(
  districts: { slug: string; name: string }[],
  items: { district: string | null }[],
  toSlug = districtSlug,
) {
  const zones = new Map(districts.map(({ slug, name }) => [slug, name]));
  for (const { district } of items) if (district) zones.set(toSlug(district), district);
  return zones;
}

/** ¿Ese día cae entre el inicio y el fin, incluidos? Sin fin, sigue abierto. */
export const coversDay = (day: string, first: string, last: string | null) =>
  toLimaDay(first) <= day && (last === null || toLimaDay(last) >= day);

/** El momento más reciente, o `undefined` si no hay ninguno. */
export const latestMoment = (moments: (string | null | undefined)[]) =>
  moments.flatMap((moment) => moment ?? []).sort((a, b) => Date.parse(b) - Date.parse(a))[0];
