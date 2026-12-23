// Tránsito y movilidad: estado de las vías, transporte y fuentes oficiales.
//
// NexoCiudad informa; no reemplaza a la Policía, las municipalidades, el MTC ni la SUTRAN. Lo que
// avisa un vecino se muestra como pendiente hasta que alguien del equipo lo confirma.
import { z } from "zod";

import type { CityItem } from "@/lib/city-content";
import { isCurrent } from "@/lib/map-items";
import { normalizeText } from "@/lib/nexociudad-data";
import type { SecurityGuide } from "@/lib/security";

export const TRAFFIC = "transito";

export const incidentTypes: Record<string, string> = {
  cierre: "Cierre temporal",
  restriccion: "Restricción",
  desvio: "Desvío",
  obra: "Obra vial",
  mantenimiento: "Mantenimiento",
  accidente: "Accidente",
  congestion: "Congestión",
  "ruta-alterna": "Ruta alterna",
  "estado-via": "Estado de la vía",
  recomendacion: "Recomendación",
};
export type RoadState = "normal" | "restringida" | "interrumpida";
export const roadStates: Record<RoadState, string> = {
  interrumpida: "Vía interrumpida",
  restringida: "Paso restringido",
  normal: "Vía transitable",
};
export type RoadScope = "urbana" | "departamental" | "nacional";
export const roadScopes: Record<RoadScope, string> = {
  urbana: "Calles de la ciudad",
  departamental: "Vías departamentales",
  nacional: "Rutas nacionales",
};
export const transportTypes: Record<string, string> = {
  "bus-urbano": "Bus urbano",
  "bus-interprovincial": "Bus interprovincial",
  combi: "Combi",
  colectivo: "Colectivo",
  taxi: "Taxi",
  mototaxi: "Mototaxi",
  otro: "Otro",
};
export const terminalKinds: Record<string, string> = {
  terminal: "Terminal terrestre",
  aeropuerto: "Aeropuerto",
  paradero: "Paradero",
  punto: "Punto de movilidad",
};

export type TrafficInfo = {
  type: string;
  /** `null` solo en una recomendación general. */
  state: RoadState | null;
  scope: RoadScope | null;
  road: string | null;
  cause: string | null;
  detour: string | null;
  startsAt: string | null;
  verifiedOn: string | null;
  /** Trazado comprobado del tramo o del desvío. */
  route: [number, number][] | null;
};
export type TransitInfo = {
  type: string;
  operator: string | null;
  origin: string | null;
  destination: string | null;
  stops: string[];
  schedule: string | null;
  fare: string | null;
  authorization: string | null;
  verifiedOn: string | null;
};
export type TerminalInfo = {
  kind: string;
  operator: string | null;
  address: string | null;
  hours: string | null;
  phone: string | null;
  phoneHref: string | undefined;
  verifiedOn: string | null;
};

/** Color del marcador y de la placa. Va siempre con icono y texto. */
export type RoadTone = "closed" | "limited" | "open" | "works";
export function roadTone({ type, state }: TrafficInfo): RoadTone {
  if (state === "interrumpida") return "closed";
  if (type === "obra" || type === "mantenimiento") return "works";
  return state === "normal" ? "open" : "limited";
}

/** «PE-5N» en «PE-5N, carretera Federico Basadre». Las calles no tienen código. */
export const roadCode = (road: string | null) =>
  road?.match(/\b(PE|HU)-\d{1,4}[A-Z]{0,2}\b/)?.[0] ?? null;

export const PENDING_REPORT = "Reporte ciudadano pendiente de confirmación";
/** De dónde sale la información. Nunca se da por oficial lo que no lo es. */
export function trustLabel(item: CityItem): string {
  if (item.type === "community") return PENDING_REPORT;
  if (item.tag === "Fuente oficial") return "Información oficial";
  if (item.type === "closure")
    return item.source.url
      ? "Información oficial"
      : "Reportado por la comunidad y revisado por el equipo";
  if (item.news?.fromCitizens) return "Reportado por la comunidad y confirmado";
  return "Verificado por el equipo";
}

/** Zona en palabras. Una carretera sin distrito no es «toda la ciudad». */
export function zoneLabel(item: CityItem): string {
  if (item.district) return item.district;
  if (item.work) return item.work.site ?? "Distrito por precisar";
  if (item.alert) return "Varias zonas";
  const scope = item.traffic?.scope;
  return scope && scope !== "urbana" ? "Distrito por precisar" : "Toda la ciudad";
}

/** «hace 5 min», «hace 3 h», «hace 2 días». */
export function ago(moment: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(moment)) / 60_000));
  if (minutes < 1) return "hace un momento";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return `hace ${days} ${days === 1 ? "día" : "días"}`;
}

export const districtSlug = (name: string) => normalizeText(name).replace(/\s+/g, "-");

export const trafficSearchSchema = z.object({
  via: z.enum(["urbana", "departamental", "nacional"]).optional().catch(undefined),
});
export type TrafficFilters = {
  tema?: string | undefined;
  distrito?: string | undefined;
  via?: RoadScope | undefined;
};

export type Incident = CityItem & { traffic: TrafficInfo };
export type TransitRoute = CityItem & { transit: TransitInfo };
export type Terminal = CityItem & { terminal: TerminalInfo };

const urgency: (RoadState | null)[] = ["interrumpida", "restringida", "normal", null];

/** Lo vigente, separado: vías, recomendaciones, reportes sin confirmar, rutas y terminales. */
export function splitTraffic(items: CityItem[], now: number) {
  const current = items.filter((item) => item.type !== "event" && isCurrent(item, now));
  const incidents = current.filter((item): item is Incident => item.traffic !== undefined);
  return {
    roads: incidents
      .filter(({ traffic }) => traffic.type !== "recomendacion")
      .sort(
        (a, b) =>
          urgency.indexOf(a.traffic.state) - urgency.indexOf(b.traffic.state) ||
          Date.parse(b.changedAt ?? b.date) - Date.parse(a.changedAt ?? a.date),
      ),
    advice: incidents.filter(({ traffic }) => traffic.type === "recomendacion"),
    // Lo resuelto ya no sirve para decidir por dónde ir.
    reports: current.filter(
      (item) =>
        item.type === "community" &&
        item.category === TRAFFIC &&
        item.community?.kind === "report" &&
        item.community.status !== "resolved",
    ),
    routes: current.filter((item): item is TransitRoute => item.transit !== undefined),
    terminals: current.filter((item): item is Terminal => item.terminal !== undefined),
  };
}

export function matchesPlace(item: CityItem, filters: TrafficFilters, query: string): boolean {
  if (filters.distrito) {
    const own = item.district && districtSlug(item.district);
    // Un aviso para toda la ciudad vale en cualquier distrito; una carretera, no.
    if (own ? own !== filters.distrito : zoneLabel(item) !== "Toda la ciudad") return false;
  }
  const { traffic, transit, terminal } = item;
  return normalizeText(
    [
      item.title,
      item.summary,
      item.district,
      traffic?.road,
      traffic?.cause,
      traffic?.detour,
      transit?.operator,
      transit?.origin,
      transit?.destination,
      ...(transit?.stops ?? []),
      terminal?.operator,
      terminal?.address,
    ].join(" "),
  ).includes(normalizeText(query.trim()));
}

export const matchesRoad = ({ traffic }: Incident, filters: TrafficFilters) =>
  (!filters.tema || traffic.type === filters.tema) &&
  (!filters.via || traffic.scope === filters.via);

/** Dónde confirmar antes de salir. Enlaces comprobados el 22 de diciembre de 2026. */
export const officialLinks: { scope: RoadScope; name: string; use: string; url: string }[] = [
  {
    scope: "nacional",
    name: "Alertas viales de SUTRAN",
    use: "Mapa de tramos restringidos e interrumpidos",
    url: "https://alertasviales.sutran.gob.pe/",
  },
  {
    scope: "nacional",
    name: "Visor de vías nacionales",
    use: "Emergencias en rutas PE, del MTC",
    url: "https://saecoe.mtc.gob.pe/visor",
  },
  {
    scope: "nacional",
    name: "Provías Nacional",
    use: "Comunicados de obras y emergencias",
    url: "https://www.gob.pe/pvn",
  },
  {
    scope: "departamental",
    name: "Emergencias en vías departamentales",
    use: "Visor de Provías Descentralizado",
    url: "https://emergencia.proviasdes.gob.pe/",
  },
  {
    scope: "departamental",
    name: "Transportes Huánuco",
    use: "Dirección Regional de Transportes",
    url: "https://www.drtchco.gob.pe/",
  },
  {
    scope: "nacional",
    name: "Defensa Civil",
    use: "Avisos de huaicos y lluvias, de INDECI",
    url: "https://www.gob.pe/indeci",
  },
];

/** Redacción propia a partir de la fuente enlazada. */
export const trafficGuides: (SecurityGuide & { audience: string })[] = [
  {
    id: "peatones",
    audience: "Peatones",
    title: "Cruza donde te vean",
    summary: "Vereda, paso marcado y distancia.",
    themes: [],
    steps: [
      "Camina por la vereda o la berma.",
      "Cruza por el paso marcado. Si no hay, cruza en línea recta, no en diagonal.",
      "Espera a que los vehículos estén lejos: al menos 40 metros en una calle y 60 en una avenida.",
      "En una vía rápida, usa solo el puente peatonal.",
    ],
    sourceName: "Ministerio de Transportes",
    sourceUrl:
      "https://www.gob.pe/institucion/mtc/noticias/1431086-mtc-recuerda-que-la-seguridad-y-proteccion-del-peaton-involucra-a-todos-los-usuarios-de-la-via",
    sourceDate: "2026-08-17",
  },
  {
    id: "conductores",
    audience: "Conductores",
    title: "Antes de salir a carretera",
    summary: "Vehículo, papeles y velocidad.",
    themes: [],
    steps: [
      "Comprueba frenos, luces, dirección y neumáticos.",
      "Lleva llanta de repuesto, triángulo y extintor.",
      "Ten vigentes el SOAT y la revisión técnica.",
      "Baja la velocidad en curvas, puentes y cruces.",
    ],
    sourceName: "Ministerio de Transportes",
    sourceUrl:
      "https://www.gob.pe/institucion/mtc/noticias/1421605-mtc-exhorta-a-conductores-a-adoptar-medidas-de-seguridad-durante-el-feriado-largo-por-fiestas-patrias",
    sourceDate: "2026-07-21",
  },
  {
    id: "pasajeros",
    audience: "Pasajeros",
    title: "Si algo va mal en el viaje",
    summary: "Qué anotar y a quién avisar.",
    themes: [],
    steps: [
      "Anota la placa, la empresa, la hora y el lugar.",
      "Avisa si el bus corre demasiado, recoge gente fuera de paradero o tiene cinturones dañados.",
      "Fiscafono de SUTRAN: 999 382 606, gratuito y a toda hora.",
      "Si hay heridos, llama primero al 110 o al 116.",
    ],
    sourceName: "SUTRAN, en el diario oficial El Peruano",
    sourceUrl:
      "https://elperuano.pe/noticia/286440-fiscafono-sutran-la-linea-gratuita-que-te-protege-durante-tus-viajes",
    sourceDate: null,
  },
];
