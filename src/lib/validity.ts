// Qué sigue vigente y qué ya empezó. No importa ningún módulo al ejecutarse: lo usan el mapa y
// Tránsito, y así no se cargan en círculo.
import type { CityItem } from "@/lib/city-content";

export const started = (item: CityItem, now: number) => Date.parse(item.date) <= now;

/** Vigente. La base ya lo filtra; esto cubre lo que vence con la página abierta. */
export function isCurrent(item: CityItem, now: number) {
  if (item.until !== null && Date.parse(item.until) <= now) return false;
  return item.type !== "closure" || started(item, now);
}
