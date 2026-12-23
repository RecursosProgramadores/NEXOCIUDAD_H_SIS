// Obras públicas: qué se construye, quién responde y en qué va, siempre con su fuente oficial.
//
// Nada se calcula ni se completa: un avance, un monto o un plazo solo existe si la entidad lo publicó.
import { z } from "zod";

import { toLimaDay } from "@/lib/calendar";
import type { CityItem } from "@/lib/city-content";
import { normalizeText } from "@/lib/nexociudad-data";
import { districtSlug } from "@/lib/traffic";

export const workTypes: Record<string, string> = {
  "pistas-veredas": "Pistas y veredas",
  "mantenimiento-vial": "Mantenimiento vial",
  puentes: "Puente",
  drenaje: "Drenaje y alcantarillado",
  "agua-saneamiento": "Agua y saneamiento",
  colegios: "Colegio",
  salud: "Hospital o centro de salud",
  parques: "Parque o área verde",
  alumbrado: "Alumbrado público",
  mercados: "Mercado",
  seguridad: "Seguridad ciudadana",
  deporte: "Infraestructura deportiva",
  prevencion: "Prevención de riesgos",
  otra: "Otra obra",
};

export const workStates = {
  anunciada: "Anunciada",
  expediente: "En expediente técnico",
  contratacion: "En contratación",
  contratada: "Contratada",
  ejecucion: "En ejecución",
  suspendida: "Suspendida",
  paralizada: "Paralizada",
  culminada: "Culminada",
  recepcion: "En recepción",
  mantenimiento: "En mantenimiento",
  cancelada: "Cancelada",
  "sin-informacion": "Sin información actualizada",
} as const;
export type WorkState = keyof typeof workStates;
const stateKeys = Object.keys(workStates) as [WorkState, ...WorkState[]];

export const amountKinds: Record<string, string> = {
  inversion: "Inversión",
  presupuesto: "Presupuesto",
  contrato: "Monto contratado",
};

export type WorkInfo = {
  type: string;
  /** `null`: la fuente no permite confirmarlo. */
  state: WorkState | null;
  code: string | null;
  institution: string | null;
  unit: string | null;
  /** Centro poblado, calle o referencia. */
  site: string | null;
  /** Calles o zonas afectadas. */
  area: string | null;
  startsAt: string | null;
  dueOn: string | null;
  amount: { value: number; label: string } | null;
  contractor: string | null;
  progress: { value: number; on: string } | null;
  beneficiaries: string | null;
  documents: { title: string; url: string }[];
  /** Última vez que alguien del equipo abrió la fuente. */
  checkedAt: string | null;
};
export type WorkItem = CityItem & { work: WorkInfo };
export const isWork = (item: CityItem): item is WorkItem => item.work !== undefined;

export const PENDING_STATE = "Estado pendiente de verificación oficial";
export const NO_WORK_POINT = "Ubicación exacta no disponible";
export const WORK_NOTICE =
  "NexoCiudad organiza información pública. La entidad responsable es la única fuente oficial sobre el avance, plazo y ejecución de la obra.";

/** Pasado este plazo sin revisar la fuente, no se afirma en qué va la obra. */
export const STALE_DAYS = 90;
const settled: (WorkState | null)[] = ["culminada", "cancelada"];

export function workState({ work }: WorkItem, now: number): WorkState | null {
  if (work.state === null || settled.includes(work.state)) return work.state;
  const checked = work.checkedAt ? Date.parse(work.checkedAt) : null;
  return checked !== null && now - checked > STALE_DAYS * 86_400_000
    ? "sin-informacion"
    : work.state;
}
export function workStateLabel(item: WorkItem, now: number) {
  const state = workState(item, now);
  return state ? workStates[state] : PENDING_STATE;
}

/** Familia de color. Siempre va con icono y texto. */
export type WorkTone = "planned" | "hiring" | "active" | "stopped" | "done" | "unknown";
const tones: Record<WorkState, WorkTone> = {
  anunciada: "planned",
  expediente: "planned",
  contratacion: "hiring",
  contratada: "hiring",
  ejecucion: "active",
  mantenimiento: "active",
  suspendida: "stopped",
  paralizada: "stopped",
  culminada: "done",
  recepcion: "done",
  cancelada: "unknown",
  "sin-informacion": "unknown",
};
export const workTone = (state: WorkState | null): WorkTone => (state ? tones[state] : "unknown");

/** Sin distrito confirmado vale el lugar que da la fuente. */
export const workZone = (item: WorkItem) =>
  item.district ?? item.work.site ?? "Distrito por precisar";

export const formatSoles = (value: number) =>
  `S/ ${value.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** «Acta | https://…» → título y enlace. Lo que no cumple el formato no se muestra. */
export const readDocuments = (lines: string[] | null) =>
  (lines ?? []).flatMap((line) => {
    const [title, url] = line.split(" | ");
    return title && url && /^https?:\/\//.test(url) ? [{ title, url }] : [];
  });

const lastChange = (item: WorkItem) => Date.parse(item.changedAt ?? item.date);

/** Cada obra va en un solo grupo de tarjetas; calles y novedades son listas cortas. */
export function splitWorks(items: WorkItem[], now: number) {
  const by = (...wanted: WorkTone[]) =>
    items
      .filter((item) => wanted.includes(workTone(workState(item, now))))
      .sort((a, b) => lastChange(b) - lastChange(a));
  return {
    active: by("active"),
    stopped: by("stopped"),
    upcoming: by("planned", "hiring"),
    done: by("done"),
    unknown: by("unknown"),
    streets: items.filter(
      (item) => item.work.area && !["done", "unknown"].includes(workTone(workState(item, now))),
    ),
    latest: [...items].sort((a, b) => lastChange(b) - lastChange(a)).slice(0, 5),
  };
}

const years = ({ work }: WorkItem): number[] => {
  const year = (day: string | null | undefined) => (day ? [Number(day.slice(0, 4))] : []);
  const known = [
    ...year(work.startsAt && toLimaDay(work.startsAt)),
    ...year(work.dueOn),
    ...year(work.progress?.on),
    ...year(work.checkedAt && toLimaDay(work.checkedAt)),
  ];
  if (!known.length) return [];
  const [first, last] = [Math.min(...known), Math.max(...known)];
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
};
export const workYears = (items: WorkItem[]) =>
  [...new Set(items.flatMap(years))].sort((a, b) => b - a);

export const workSearchSchema = z.object({
  etapa: z.enum(stateKeys).optional().catch(undefined),
  anio: z.number().int().min(1990).max(2100).optional().catch(undefined),
  punto: z.enum(["si", "no"]).optional().catch(undefined),
});
export type WorkFilters = z.output<typeof workSearchSchema> & {
  tema?: string | undefined;
  distrito?: string | undefined;
  entidad?: string | undefined;
};

export function matchesWork(item: WorkItem, filters: WorkFilters, query: string, now: number) {
  const { work } = item;
  if (filters.tema && work.type !== filters.tema) return false;
  if (filters.etapa && workState(item, now) !== filters.etapa) return false;
  if (filters.entidad && districtSlug(work.institution ?? "") !== filters.entidad) return false;
  if (filters.distrito && districtSlug(item.district ?? "") !== filters.distrito) return false;
  if (filters.anio && !years(item).includes(filters.anio)) return false;
  if (filters.punto && (filters.punto === "si") !== (item.point !== null)) return false;
  const text = normalizeText(
    [item.title, item.summary, item.district, item.kind, work.institution, work.site, work.area]
      .concat(work.code)
      .filter(Boolean)
      .join(" "),
  );
  return normalizeText(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
}

/** Buscadores públicos donde cualquiera puede comprobar una obra. */
export const workLookups = [
  {
    name: "INVIERTE.pe",
    use: "Proyecto, costo y avance de la inversión",
    url: "https://www.gob.pe/institucion/mef/pages/806-sistema-de-seguimiento-y-consulta-de-inversiones-publicas-invierte-pe",
  },
  {
    name: "INFOBRAS",
    use: "Ficha de cada obra, en la Contraloría",
    url: "https://infobras.contraloria.gob.pe/infobrasweb",
  },
  {
    name: "SEACE",
    use: "Contratos y licitaciones del Estado",
    url: "https://www.gob.pe/institucion/oece/pages/7505-consultar-los-buscadores-publicos-del-sistema-electronico-de-contrataciones-del-estado-seace",
  },
];
