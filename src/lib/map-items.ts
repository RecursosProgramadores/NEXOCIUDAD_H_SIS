// Qué entra en el mapa, de qué tipo es y cómo se filtra. Sin interfaz: se prueba por separado.
import { alertState, alertStates, isAlert } from "@/lib/alerts";
import { filterByDistrict, type CityItem } from "@/lib/city-content";
import type { Coordinates } from "@/lib/map-config";
import { isIncident, isPower, powerState, powerStateLabel } from "@/lib/power";
import { roadStates } from "@/lib/traffic";
import { isWork, workState, workStateLabel, workTone } from "@/lib/works";

export const mapKinds = [
  "closure",
  "traffic",
  "power",
  "work",
  "alert",
  "notice",
  "service",
  "event",
  "place",
  "institution",
  "business",
  "health",
  "community",
] as const;
export type MapKind = (typeof mapKinds)[number];
export type LocatedItem = CityItem & { point: Coordinates };

export const kindNames: Record<MapKind, { one: string; many: string }> = {
  closure: { one: "Cierre de calle", many: "Cierres de calle" },
  traffic: { one: "Incidencia vial", many: "Estado de vías" },
  power: { one: "Aviso eléctrico", many: "Electricidad" },
  work: { one: "Obra pública", many: "Obras" },
  alert: { one: "Alerta", many: "Alertas" },
  notice: { one: "Aviso", many: "Avisos" },
  service: { one: "Servicio", many: "Servicios" },
  event: { one: "Evento", many: "Eventos" },
  place: { one: "Lugar", many: "Lugares" },
  institution: { one: "Institución", many: "Instituciones" },
  business: { one: "Comercio", many: "Comercios" },
  health: { one: "Centro de salud", many: "Centros de salud" },
  community: { one: "Participación vecinal", many: "Comunidad" },
};

/** `null` si no va en el mapa. Una alerta es una publicación de la categoría «Alertas». Las demás solo van con punto comprobado. */
export function mapKind(item: CityItem): MapKind | null {
  // Lo resuelto sale del mapa y sigue en la página de comunidad.
  if (item.type === "community") return item.community?.status === "resolved" ? null : "community";
  if (item.facility) return "health";
  if (item.institution || item.school) return "institution";
  if (item.business) return "business";
  // Un trámite se hace en su institución, que ya tiene su marcador. Una ruta no es un punto.
  if (item.procedure || item.transit || item.education) return null;
  if (item.type !== "publication") return item.type;
  if (item.traffic) return item.traffic.type === "recomendacion" ? null : "traffic";
  if (isPower(item)) return isIncident(item) && item.power.state !== "resolved" ? "power" : null;
  if (isWork(item)) return "work";
  // Resuelta o cancelada, deja el mapa y queda en la página de Alertas.
  if (item.category === "alertas")
    return item.alert && item.alert.state !== "active" ? null : "alert";
  return item.point ? "notice" : null;
}

const started = (item: CityItem, now: number) => Date.parse(item.date) <= now;

/** Vigente. La base ya lo filtra; esto cubre lo que vence con la página abierta. */
export function isCurrent(item: CityItem, now: number) {
  if (item.until !== null && Date.parse(item.until) <= now) return false;
  return item.type !== "closure" || started(item, now);
}

/** Ocurre en este momento. Lugares y servicios lo están mientras sigan publicados. */
export function isActiveNow(item: CityItem, now: number) {
  if (isPower(item)) return powerState(item, now) === "active";
  if (isWork(item)) return workTone(workState(item, now)) === "active";
  if (isAlert(item)) return ["active", "updated"].includes(alertState(item, now));
  return isCurrent(item, now) && (item.type !== "event" || started(item, now));
}

export function stateLabel(item: CityItem, now: number): string {
  switch (mapKind(item)) {
    case "closure":
      return `Activo. ${item.status}`;
    case "traffic":
      return roadStates[item.traffic?.state ?? "normal"];
    case "power":
      return isPower(item) ? powerStateLabel(item, now) : "Aviso vigente";
    case "work":
      return isWork(item) ? workStateLabel(item, now) : "Publicado";
    case "alert":
      return isAlert(item) ? alertStates[alertState(item, now)] : "Alerta vigente";
    case "notice":
      return "Aviso vigente";
    case "event":
      return started(item, now) ? "En curso" : `Próximo: ${item.dateLabel}`;
    case "community":
      return item.status;
    default:
      return "Publicado";
  }
}

export type MapFilters = {
  kinds: ReadonlySet<MapKind>;
  district: string;
  /** Vacío: todas las categorías. */
  category: string;
  activeOnly: boolean;
};

/** Todo lo vigente que corresponde al mapa, antes de los filtros. */
export function mapItems(items: CityItem[], now: number) {
  return items.filter((item) => mapKind(item) !== null && isCurrent(item, now));
}

export function filterMapItems(items: CityItem[], filters: MapFilters, now: number) {
  return filterByDistrict(items, filters.district).filter((item) => {
    const kind = mapKind(item);
    return (
      kind !== null &&
      filters.kinds.has(kind) &&
      (!filters.category || item.category === filters.category) &&
      (!filters.activeOnly || isActiveNow(item, now))
    );
  });
}

export const isLocated = (item: CityItem): item is LocatedItem => item.point !== null;
