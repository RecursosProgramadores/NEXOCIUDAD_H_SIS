// Electricidad y alumbrado: cortes, riesgos, consejos y trámites, siempre con su comunicado oficial.
//
// NexoCiudad no distribuye energía ni atiende averías. Los comunicados se registran a mano: no hay
// una API pública de cortes, así que nada de esto se presenta como información al instante.
import { z } from "zod";

import { toLimaDay } from "@/lib/calendar";
import type { CityItem } from "@/lib/city-content";
import { normalizeText } from "@/lib/nexociudad-data";
import { districtSlug } from "@/lib/traffic";

export const POWER = "electricidad";

export const powerIncidents: Record<string, string> = {
  "corte-programado": "Corte programado",
  "corte-inesperado": "Corte inesperado",
  mantenimiento: "Mantenimiento",
  alumbrado: "Alumbrado público",
  "cable-caido": "Cable caído",
  "poste-danado": "Poste dañado",
  riesgo: "Riesgo eléctrico",
};
export const powerInfo: Record<string, string> = {
  "nuevo-suministro": "Nuevo suministro",
  tramites: "Trámites y pagos",
  reclamos: "Reclamos",
  tarifas: "Tarifas y derechos del usuario",
  seguridad: "Seguridad eléctrica",
  electrificacion: "Electrificación rural",
  comunicado: "Comunicado institucional",
};
export const powerTypes: Record<string, string> = { ...powerIncidents, ...powerInfo };
const hazards = ["cable-caido", "poste-danado", "riesgo"];

export const powerInstitutions = [
  "Electrocentro",
  "Osinergmin",
  "Ministerio de Energía y Minas",
  "Gobierno Regional Huánuco",
  "Municipalidad Provincial de Huánuco",
  "Municipalidad Distrital de Amarilis",
  "Municipalidad Distrital de Pillco Marca",
];

/** Lo que guarda la base. «Vencido» no se guarda: lo dice la fecha. */
export const storedStates = {
  scheduled: "Programado",
  active: "Activo",
  resolved: "Resuelto",
  unconfirmed: "Por confirmar",
} as const;
export type StoredState = keyof typeof storedStates;
export type PowerState = StoredState | "expired";
export const powerStates: Record<PowerState, string> = { ...storedStates, expired: "Vencido" };

export type PowerInfo = {
  type: string;
  /** `null` en consejos, trámites y comunicados. */
  state: StoredState | null;
  institution: string | null;
  area: string | null;
  startsAt: string | null;
  restoresAt: string | null;
  advice: string | null;
  /** Última vez que alguien del equipo abrió la fuente. */
  checkedAt: string | null;
};
export type PowerItem = CityItem & { power: PowerInfo };
export const isPower = (item: CityItem): item is PowerItem => item.power !== undefined;
export const isIncident = ({ power }: PowerItem) => power.type in powerIncidents;

const passed = (moment: string | null, now: number) => moment !== null && Date.parse(moment) <= now;

/**
 * Estado en este momento. Un corte programado empieza a su hora sin que nadie lo toque, pero nunca
 * se da por resuelto solo: pasada la hora de restablecimiento queda por confirmar.
 */
export function powerState({ power, until }: PowerItem, now: number): PowerState | null {
  if (power.state === null) return null;
  if (passed(until, now)) return "expired";
  if (power.state === "resolved" || power.state === "unconfirmed") return power.state;
  if (power.startsAt && !passed(power.startsAt, now)) return "scheduled";
  return passed(power.restoresAt, now) ? "unconfirmed" : "active";
}

/** Dice si lo activo está confirmado o solo se deduce del horario del comunicado. */
export function powerStateLabel(item: PowerItem, now: number): string {
  const state = powerState(item, now);
  if (state === null) return "Informativo";
  if (state === "active" && item.power.state === "scheduled")
    return "Activo según el horario anunciado";
  if (state === "unconfirmed" && item.power.state !== "unconfirmed")
    return "Restablecimiento por confirmar";
  return powerStates[state];
}

export type PowerPriority = "alta" | "media" | "baja";
/** Se calcula: nadie la escribe a mano. */
export function powerPriority(item: PowerItem, now: number): PowerPriority {
  const state = powerState(item, now);
  if (state === null || state === "resolved" || state === "expired") return "baja";
  if (hazards.includes(item.power.type)) return "alta";
  return state === "active" && item.power.type !== "alumbrado" ? "alta" : "media";
}

/** Familia de color. Siempre va con icono y texto. */
export type PowerTone = "planned" | "risk" | "light" | "info";
export function powerTone(type: string): PowerTone {
  if (type === "alumbrado") return "light";
  if (type === "corte-programado" || type === "mantenimiento") return "planned";
  return type in powerIncidents ? "risk" : "info";
}

/** Un aviso sin distrito no es «toda la ciudad». */
export const powerZone = (item: PowerItem) =>
  item.district ?? (isIncident(item) ? "Distrito por precisar" : "Región Huánuco");

const priorities: PowerPriority[] = ["alta", "media", "baja"];

/** Lo vigente, repartido por secciones y con lo urgente primero. */
export function splitPower(items: CityItem[], now: number) {
  const all = items.filter(isPower).filter((item) => !passed(item.until, now));
  const incidents = all
    .filter(isIncident)
    .sort(
      (a, b) =>
        priorities.indexOf(powerPriority(a, now)) - priorities.indexOf(powerPriority(b, now)) ||
        Date.parse(a.power.startsAt ?? a.date) - Date.parse(b.power.startsAt ?? b.date),
    );
  const info = (...types: string[]) => all.filter(({ power }) => types.includes(power.type));
  const isCut = ({ power }: PowerItem) =>
    power.type !== "alumbrado" && !hazards.includes(power.type);
  return {
    incidents,
    risks: incidents.filter(({ power }) => hazards.includes(power.type)),
    cuts: incidents.filter(
      (item) => isCut(item) && ["active", "unconfirmed"].includes(powerState(item, now)!),
    ),
    planned: incidents.filter((item) => isCut(item) && powerState(item, now) === "scheduled"),
    solved: incidents.filter((item) => isCut(item) && powerState(item, now) === "resolved"),
    lights: incidents.filter(({ power }) => power.type === "alumbrado"),
    safety: info("seguridad"),
    guides: info("tramites", "nuevo-suministro", "reclamos", "tarifas"),
    projects: info("electrificacion", "comunicado"),
    // Oficinas y trámites viven en Trámites: aquí solo se muestran.
    offices: items.filter((item) => item.institution && isPowerName(item.title)),
    procedures: items.filter(
      ({ procedure }) => procedure?.institution && isPowerName(procedure.institution.name),
    ),
  };
}
const isPowerName = (name: string) => /electrocentro|osinergmin/i.test(name);

export const powerSearchSchema = z.object({
  situacion: z
    .enum(["programado", "activo", "resuelto", "por-confirmar"])
    .optional()
    .catch(undefined),
  fecha: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)
    .optional()
    .catch(undefined),
});
export type PowerFilters = z.output<typeof powerSearchSchema> & {
  tema?: string | undefined;
  distrito?: string | undefined;
  entidad?: string | undefined;
};
export const situations: Record<NonNullable<PowerFilters["situacion"]>, PowerState> = {
  activo: "active",
  programado: "scheduled",
  "por-confirmar": "unconfirmed",
  resuelto: "resolved",
};

const includes = (parts: (string | null | undefined)[], query: string) => {
  const text = normalizeText(parts.filter(Boolean).join(" "));
  return normalizeText(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
};

export function matchesPower(item: PowerItem, filters: PowerFilters, query: string, now: number) {
  const { power } = item;
  if (filters.tema && power.type !== filters.tema) return false;
  if (filters.entidad && districtSlug(power.institution ?? "") !== filters.entidad) return false;
  if (filters.situacion && powerState(item, now) !== situations[filters.situacion]) return false;
  if (filters.fecha) {
    // «¿Habrá corte ese día?»: cuenta cualquier día entre el inicio y el restablecimiento.
    const last = power.restoresAt ?? item.until;
    if (
      !power.state ||
      !power.startsAt ||
      toLimaDay(power.startsAt) > filters.fecha ||
      (last !== null && toLimaDay(last) < filters.fecha)
    )
      return false;
  }
  if (filters.distrito && isIncident(item)) {
    // Un corte puede abarcar varios distritos: vale también si la zona lo nombra.
    const own = item.district && districtSlug(item.district);
    if (own !== filters.distrito && !districtSlug(power.area ?? "").includes(filters.distrito))
      return false;
  }
  return includes(
    [item.title, item.summary, item.district, power.area, power.institution, item.kind],
    query,
  );
}

/** Lo que no es un aviso eléctrico (oficinas y trámites) solo atiende al texto. */
export const matchesText = (item: CityItem, query: string) =>
  includes([item.title, item.summary, item.institution?.address, item.district], query);

export const POWER_WARNING =
  "Para emergencias eléctricas o cables caídos, aléjate del lugar y comunícate con la empresa responsable o con los canales oficiales.";
export const NO_POWER_POINT = "Ubicación no disponible. Consulta el comunicado oficial.";

/** Páginas y teléfonos comprobados en gob.pe el 22 de diciembre de 2026. */
export const powerContacts = {
  company: {
    name: "Electrocentro",
    url: "https://www.gob.pe/institucion/electrocentro/contacto-y-numeros-de-emergencias",
    phone: "0801 71 002",
    whatsapp: "https://wa.me/51992060020",
    /** Pide el número de suministro, así que la consulta la hace cada persona. */
    outages: "https://servicios.distriluz.com.pe/OficinaVirtual/Home/Interrupciones",
  },
  regulator: {
    name: "Osinergmin",
    url: "https://www.gob.pe/9304-reportar-inconformidades-con-el-servicio-electrico",
    phone: "1840",
  },
};

/** Un corte se avisa a la empresa; alumbrado y riesgos, al reporte de Osinergmin. */
export const reportChannel = (type: string) =>
  type.startsWith("corte") || type === "mantenimiento"
    ? powerContacts.company
    : powerContacts.regulator;

export const powerReports: { type: string; label: string }[] = [
  { type: "corte-inesperado", label: "Me quedé sin luz" },
  { type: "cable-caido", label: "Cable caído" },
  { type: "poste-danado", label: "Poste dañado" },
  { type: "alumbrado", label: "Luminaria apagada" },
  { type: "riesgo", label: "Otro riesgo eléctrico" },
];
