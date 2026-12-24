import type { CityItem } from "@/lib/city-item";
import { itemKey } from "./labels";

/** Lo que ya ordena cada tipo: los lugares, por nombre; los servicios, por fecha y nombre; el resto, por fecha. */
const tieKey = ({ type, date, title }: CityItem) =>
  JSON.stringify([
    type,
    type === "place" ? "" : date,
    ["place", "service"].includes(type) && title,
  ]);

/**
 * La base entrega en cualquier orden lo que empata, y la página cambiaba al recargar. Aquí decide
 * la dirección de la ficha, que es única y no cambia: no indica importancia. Solo se recolocan entre
 * sí los empatados que ya iban seguidos; lo demás se queda donde estaba.
 */
export function steadyOrder(items: CityItem[]): CityItem[] {
  const runs: CityItem[][] = [];
  for (const item of items) {
    const run = runs.at(-1);
    if (run?.[0] && tieKey(run[0]) === tieKey(item)) run.push(item);
    else runs.push([item]);
  }
  return runs.flatMap((run) => run.sort((a, b) => (itemKey(a) < itemKey(b) ? -1 : 1)));
}
