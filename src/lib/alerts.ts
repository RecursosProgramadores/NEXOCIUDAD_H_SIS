// Alertas oficiales: qué pasa, dónde, qué tan serio es según la fuente y hasta cuándo vale.
//
// NexoCiudad no decide el nivel ni la vigencia: los copia de la entidad que emite el aviso.
import { z } from "zod";

import { formatDay, formatMoment, toLimaDay } from "@/lib/calendar";
import type { CityItem } from "@/lib/city-content";
import { normalizeText } from "@/lib/nexociudad-data";
import { isIncident, isPower } from "@/lib/power";
import { emergencyNumbers } from "@/lib/security";
import { districtSlug } from "@/lib/traffic";

export const ALERTS = "alertas";

export const alertTypes: Record<string, string> = {
  meteorologica: "Meteorológica",
  geologica: "Geológica",
  hidrologica: "Hidrológica",
  vial: "Vial",
  incendio: "Incendio",
  seguridad: "Seguridad",
  salud: "Salud pública",
  servicio: "Servicio público",
  electrico: "Riesgo eléctrico",
  evacuacion: "Evacuación",
  desaparecidos: "Desaparecidos",
  comunicado: "Comunicado institucional",
  prevencion: "Prevención",
};

/** De menor a mayor. */
export const alertLevels = {
  informativa: "Informativa",
  preventiva: "Preventiva",
  importante: "Importante",
  alta: "Alta",
  critica: "Crítica",
} as const;
export type AlertLevel = keyof typeof alertLevels;
const levelKeys = Object.keys(alertLevels) as [AlertLevel, ...AlertLevel[]];
/** De 1 a 5. */
export const levelRank = (level: AlertLevel) => levelKeys.indexOf(level) + 1;

export const storedAlertStates = {
  active: "Activa",
  resolved: "Resuelta",
  cancelled: "Cancelada",
} as const;
export type StoredAlertState = keyof typeof storedAlertStates;
export type AlertState = StoredAlertState | "upcoming" | "updated" | "expired";
export const alertStates: Record<AlertState, string> = {
  ...storedAlertStates,
  upcoming: "Próxima",
  updated: "Activa, actualizada",
  expired: "Vencida",
};

export type AlertInfo = {
  type: string;
  level: AlertLevel;
  /** Lo que dice la fuente y sustenta el nivel. */
  basis: string | null;
  state: StoredAlertState;
  institution: string | null;
  area: string | null;
  advice: string | null;
  issuedAt: string | null;
  startsAt: string | null;
  /** Cuándo termina, si la fuente no da una fecha. */
  closeCondition: string | null;
  closedAt: string | null;
  editedAt: string | null;
  checkedAt: string | null;
  documents: { title: string; url: string }[];
};
export type AlertItem = CityItem & { alert: AlertInfo };
export const isAlert = (item: CityItem): item is AlertItem => item.alert !== undefined;

export const ALERT_NOTICE =
  "Esta plataforma informa. Ante una emergencia, comunícate con el servicio oficial correspondiente.";
export const DANGER_NOTICE =
  "Si estás en peligro inmediato, llama al número oficial de emergencias correspondiente. No esperes una respuesta de NexoCiudad.";
export const NO_ALERT_POINT = "Ubicación no disponible";
export const PENDING_CITIZEN = "Reporte ciudadano pendiente de verificación";

export function alertState({ alert, until }: AlertItem, now: number): AlertState {
  if (alert.state !== "active") return alert.state;
  if (until !== null && Date.parse(until) <= now) return "expired";
  if (alert.startsAt && Date.parse(alert.startsAt) > now) return "upcoming";
  return alert.editedAt ? "updated" : "active";
}
const open: AlertState[] = ["active", "updated", "upcoming"];
/** Vigente o por empezar. Lo vencido, resuelto o cancelado nunca cuenta. */
export const isOpenAlert = (item: CityItem, now: number): item is AlertItem =>
  isAlert(item) && open.includes(alertState(item, now));

/** Familia de color. Siempre va con icono y texto. */
export type AlertTone = "info" | "prevent" | "important" | "high" | "service";
export function alertTone({ type, level }: Pick<AlertInfo, "type" | "level">): AlertTone {
  if (level === "alta" || level === "critica") return "high";
  if (type === "servicio" || type === "electrico") return "service";
  if (type === "comunicado" || level === "informativa") return "info";
  return level === "importante" ? "important" : "prevent";
}

export const alertDistrict = (item: AlertItem) => item.district ?? "Varias zonas";

/** Solo el día: es lo que publican casi todas las instituciones. */
export const alertIssued = ({ alert }: AlertItem) =>
  alert.issuedAt && formatDay(toLimaDay(alert.issuedAt));

/** Hasta cuándo vale, con lo que dijo la fuente. */
export const alertEnd = ({ alert, until }: AlertItem) =>
  alert.closedAt
    ? `Cerrada el ${formatMoment(alert.closedAt)}`
    : (alert.closeCondition ?? (until ? formatMoment(until) : null));

const lastChange = (item: AlertItem) => Date.parse(item.changedAt ?? item.date);

/** Primero lo que ya ocurre, de mayor a menor nivel; después, lo que está por empezar. */
export function splitAlerts(items: AlertItem[], now: number) {
  const later = (item: AlertItem) => Number(alertState(item, now) === "upcoming");
  const recent = (a: AlertItem, b: AlertItem) => lastChange(b) - lastChange(a);
  return {
    open: items
      .filter((item) => isOpenAlert(item, now))
      .sort(
        (a, b) =>
          later(a) - later(b) ||
          levelRank(b.alert.level) - levelRank(a.alert.level) ||
          recent(a, b),
      ),
    closed: items.filter(({ alert }) => alert.state !== "active").sort(recent),
  };
}

/** Una vía ya transitable no cuenta como incidencia. */
export const isRoadIssue = ({ traffic }: CityItem) =>
  traffic !== undefined && traffic.state !== null && traffic.state !== "normal";
/** Un consejo o un corte ya resuelto no es una novedad. */
export const isPowerIssue = (item: CityItem) =>
  isPower(item) && isIncident(item) && item.power.state !== "resolved";
/** Lo vigente de otras secciones que también puede afectar: no son alertas oficiales. */
export const isOtherIssue = (item: CityItem) =>
  item.type === "closure" || isRoadIssue(item) || isPowerIssue(item);

export const alertSearchSchema = z.object({
  gravedad: z.enum(levelKeys).optional().catch(undefined),
  aviso: z
    .enum(["activas", "actualizadas", "proximas", "resueltas", "canceladas"])
    .optional()
    .catch(undefined),
});
export type AlertFilters = z.output<typeof alertSearchSchema> & {
  tema?: string | undefined;
  distrito?: string | undefined;
  entidad?: string | undefined;
  fecha?: string | undefined;
};
export const alertStateFilters: Record<
  NonNullable<AlertFilters["aviso"]>,
  { label: string; states: AlertState[] }
> = {
  activas: { label: "Activas", states: ["active", "updated"] },
  actualizadas: { label: "Actualizadas", states: ["updated"] },
  proximas: { label: "Próximas", states: ["upcoming"] },
  resueltas: { label: "Resueltas", states: ["resolved"] },
  canceladas: { label: "Canceladas", states: ["cancelled"] },
};

export function matchesAlert(item: AlertItem, filters: AlertFilters, query: string, now: number) {
  const { alert } = item;
  if (filters.tema && alert.type !== filters.tema) return false;
  if (filters.gravedad && alert.level !== filters.gravedad) return false;
  if (filters.entidad && districtSlug(alert.institution ?? "") !== filters.entidad) return false;
  if (filters.aviso && !alertStateFilters[filters.aviso].states.includes(alertState(item, now)))
    return false;
  // Sin distrito, la alerta abarca varias zonas: vale para cualquiera.
  if (filters.distrito && item.district && districtSlug(item.district) !== filters.distrito)
    return false;
  if (filters.fecha) {
    // «¿Había una alerta ese día?»: cuenta cualquier día entre el inicio y el fin.
    const first = alert.startsAt ?? item.date;
    const last = alert.closedAt ?? item.until;
    if (toLimaDay(first) > filters.fecha || (last !== null && toLimaDay(last) < filters.fecha))
      return false;
  }
  const text = normalizeText(
    [item.title, item.summary, item.district, alertTypes[alert.type]]
      .concat(alert.area, alert.institution, alert.advice)
      .filter(Boolean)
      .join(" "),
  );
  return normalizeText(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
}

const phones: Record<string, string[]> = {
  vial: ["110", "105", "116"],
  incendio: ["116", "115"],
  seguridad: ["105", "1818"],
  desaparecidos: ["105", "1818"],
  salud: ["106"],
  electrico: ["116", "105"],
};
/** Números nacionales que atienden ese tipo de emergencia, ya comprobados en su fuente oficial. */
export const alertPhones = (type: string) =>
  (phones[type] ?? ["115", "116", "105"]).flatMap(
    (wanted) => emergencyNumbers.find(({ number }) => number === wanted) ?? [],
  );
/** Los de la página de Alertas. */
export const mainPhones = emergencyNumbers.filter(({ number }) =>
  ["105", "116", "106", "115", "110", "100"].includes(number),
);

/** Dónde comprobar un aviso por cuenta propia. */
export const alertSources = [
  {
    name: "SENAMHI",
    use: "Lluvias, tormentas y heladas",
    url: "https://www.senamhi.gob.pe/?p=aviso-meteorologico",
    icon: "rain",
  },
  {
    name: "COEN",
    use: "Emergencias en curso en el país",
    url: "https://www.gob.pe/indeci",
    icon: "center",
  },
  {
    name: "INDECI",
    use: "Preparación y respuesta ante desastres",
    url: "https://www.gob.pe/indeci",
    icon: "shield",
  },
  {
    name: "CENEPRED",
    use: "Zonas de riesgo y prevención",
    url: "https://www.gob.pe/cenepred",
    icon: "mountain",
  },
  {
    name: "SUTRAN",
    use: "Carreteras interrumpidas o restringidas",
    url: "https://alertasviales.sutran.gob.pe/",
    icon: "road",
  },
  {
    name: "Bomberos",
    use: "Incendios y rescates",
    url: "https://portal.bomberosperu.gob.pe/",
    icon: "fire",
  },
] as const;
