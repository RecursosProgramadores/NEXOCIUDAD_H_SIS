// Seguridad ciudadana: números de emergencia, consejos y clasificación de lo publicado.
//
// Los números nacionales y los consejos van en el código para verse aunque falle la base. Los
// contactos locales vienen del directorio de servicios, donde el equipo los verifica.
import { z } from "zod";

import type { CityItem } from "@/lib/city-content";
import { normalizeText } from "@/lib/nexociudad-data";

export const SECURITY = "seguridad";

/** Día en que se comprobó cada número en su fuente oficial. */
export const NUMBERS_CHECKED_ON = "2026-12-22";
export const GUIDES_REVIEWED_ON = "2026-12-22";

const pnp = "https://www.gob.pe/institucion/pnp/contacto-y-numeros-de-emergencias";
const pcm = "https://www.gob.pe/547-telefonos-de-emergencia";

export type EmergencyNumber = {
  number: string;
  name: string;
  use: string;
  /** `null` si la fuente oficial no lo indica: no se supone. */
  schedule: string | null;
  coverage: string;
  sourceName: string;
  sourceUrl: string;
};

export const emergencyNumbers: EmergencyNumber[] = [
  {
    number: "105",
    name: "Policía Nacional",
    use: "Robos, agresiones o peligro",
    schedule: null,
    coverage: "Todo el Perú",
    sourceName: "PNP",
    sourceUrl: pnp,
  },
  {
    number: "116",
    name: "Bomberos",
    use: "Incendios y rescates",
    schedule: null,
    coverage: "Todo el Perú",
    sourceName: "PNP",
    sourceUrl: pnp,
  },
  {
    number: "106",
    name: "SAMU",
    use: "Urgencias médicas",
    schedule: "24 horas, según DIRESA Huánuco",
    coverage: "Regiones con SAMU, incluida Huánuco",
    sourceName: "Gob.pe",
    sourceUrl: pcm,
  },
  {
    number: "100",
    name: "Línea 100",
    use: "Violencia familiar o sexual",
    schedule: "24 horas, todos los días",
    coverage: "Todo el Perú",
    sourceName: "Ministerio de la Mujer",
    sourceUrl:
      "https://www.gob.pe/institucion/mimp/noticias/1244703-mimp-recuerda-que-la-linea-100-brinda-atencion-gratuita-y-confidencial-las-24-horas",
  },
  {
    number: "110",
    name: "Policía de Carreteras",
    use: "Emergencias en carretera",
    schedule: null,
    coverage: "Todo el Perú",
    sourceName: "PNP",
    sourceUrl: pnp,
  },
  {
    number: "115",
    name: "Defensa Civil",
    use: "Huaicos, sismos e inundaciones",
    schedule: null,
    coverage: "Todo el Perú",
    sourceName: "Gob.pe",
    sourceUrl: pcm,
  },
  {
    number: "1818",
    name: "Central Única de Denuncias",
    use: "Denuncias, también anónimas",
    schedule: "24 horas, todos los días",
    coverage: "Todo el Perú",
    sourceName: "Ministerio del Interior",
    sourceUrl: "https://www.gob.pe/908-central-unica-de-denuncias-cud",
  },
];

export const securityThemes = {
  prevencion: "Prevención",
  vecinal: "Seguridad vecinal",
  transito: "Tránsito",
  estafas: "Estafas",
  violencia: "Violencia",
  incendios: "Incendios",
  desastres: "Desastres",
  desapariciones: "Desapariciones",
  emergencias: "Emergencias",
  campanas: "Campañas",
} as const;
export type SecurityTheme = keyof typeof securityThemes;
export const ALERT_TAG = "alerta";

export const isTheme = (value: string | undefined): value is SecurityTheme =>
  value !== undefined && Object.hasOwn(securityThemes, value);

export const securitySearchSchema = z.object({
  tema: z.string().optional().catch(undefined),
  distrito: z.string().optional().catch(undefined),
});
export type SecurityFilters = z.output<typeof securitySearchSchema>;

/** Temas de reporte que van a la bandeja de Seguridad, con su tema en la página. */
export const securityTopics: Record<string, SecurityTheme> = {
  seguridad: "vecinal",
  robos: "prevencion",
  estafas: "estafas",
  violencia: "violencia",
  incendios: "incendios",
  desastres: "desastres",
  desapariciones: "desapariciones",
};
export const isSecurityTopic = (slug: string) => Object.hasOwn(securityTopics, slug);

/** A quién llamar antes de escribir a NexoCiudad, según el tema del reporte. */
export function topicHelp(topic: string): { number: string; text: string } {
  switch (topic) {
    case "violencia":
      return { number: "100", text: "Línea 100: orientación gratuita y confidencial" };
    case "incendios":
      return { number: "116", text: "Bomberos, si hay fuego o humo" };
    case "desastres":
      return { number: "115", text: "Defensa Civil" };
    case "estafas":
      return { number: "1818", text: "Central Única de Denuncias" };
    default:
      return { number: "105", text: "Policía Nacional" };
  }
}

export type SecurityGuide = {
  id: string;
  title: string;
  summary: string;
  themes: SecurityTheme[];
  steps: string[];
  sourceName: string;
  sourceUrl: string;
  /** `null` si la fuente no lleva fecha. */
  sourceDate: string | null;
};

/** Redacción propia a partir de la fuente enlazada en cada consejo. */
export const securityGuides: SecurityGuide[] = [
  {
    id: "robo-celular",
    title: "Si te roban el celular",
    summary: "El orden importa: primero tu dinero, luego la línea.",
    themes: ["prevencion"],
    steps: [
      "Llama a tu banco y bloquea tarjetas y billeteras como Yape o Plin.",
      "Pide a tu operadora que bloquee el equipo y suspenda la línea.",
      "Denuncia el robo ante la Policía.",
      "Comprueba el bloqueo en «Checa tu IMEI», de OSIPTEL.",
      "Para prevenir: activa el PIN del chip y no guardes claves en el equipo.",
    ],
    sourceName: "OSIPTEL",
    sourceUrl:
      "https://www.gob.pe/institucion/osiptel/noticias/1323006-osiptel-que-hacer-si-te-roban-el-celular-y-a-donde-llamar-durante-las-celebraciones-por-ano-nuevo",
    sourceDate: "2025-12-30",
  },
  {
    id: "vivienda",
    title: "Si entraron a robar a tu casa",
    summary: "Avisa rápido y conserva las pruebas.",
    themes: ["vecinal", "prevencion"],
    steps: [
      "Llama al 105 o acude a la comisaría de tu zona.",
      "No toques ni ordenes nada: puede haber huellas.",
      "Si tienes recibos de lo robado, llévalos. No son obligatorios para denunciar.",
      "La denuncia es gratuita. Si no la reciben, llama al 1818.",
    ],
    sourceName: "Defensoría del Pueblo",
    sourceUrl: "https://www.defensoria.gob.pe/blog/que-hacer-en-caso-de-robo-o-hurto-en-tu-casa/",
    sourceDate: null,
  },
  {
    id: "estafas",
    title: "Mensajes que buscan estafarte",
    summary: "Se hacen pasar por tu banco, una empresa o un familiar.",
    themes: ["estafas"],
    steps: [
      "No entregues claves, códigos ni datos bancarios por mensaje.",
      "Revisa la dirección web antes de tocar un enlace.",
      "No abras archivos de remitentes que no conoces.",
      "Si caíste: guarda capturas, avisa a la entidad suplantada y cambia tus claves.",
      "Denuncia ante la Policía o en la línea 1818.",
    ],
    sourceName: "Ministerio del Interior",
    sourceUrl:
      "https://www.gob.pe/institucion/mininter/noticias/1122274-se-ciberconsciente-mininter-te-ensena-como-protegerte-y-no-caer-en-el-phishing",
    sourceDate: "2025-03-07",
  },
  {
    id: "vial",
    title: "Antes de salir a carretera",
    summary: "Revisa el vehículo, los papeles y la velocidad.",
    themes: ["transito"],
    steps: [
      "Comprueba frenos, luces, dirección y neumáticos.",
      "Lleva llanta de repuesto, triángulo y extintor.",
      "Ten vigentes el SOAT y la revisión técnica.",
      "Baja la velocidad en curvas, puentes y cruces.",
      "Guarda distancia y no uses el celular al conducir.",
    ],
    sourceName: "Ministerio de Transportes",
    sourceUrl:
      "https://www.gob.pe/institucion/mtc/noticias/1421605-mtc-exhorta-a-conductores-a-adoptar-medidas-de-seguridad-durante-el-feriado-largo-por-fiestas-patrias",
    sourceDate: "2026-07-21",
  },
  {
    id: "incendios",
    title: "Evita un incendio en casa",
    summary: "En diciembre, las luces y la pirotecnia son el mayor riesgo.",
    themes: ["incendios"],
    steps: [
      "No dejes las luces navideñas encendidas más de tres horas seguidas.",
      "Aléjalas de cortinas y adornos sintéticos.",
      "Lo más seguro es no usar pirotécnicos.",
      "Nunca los dejes en manos de menores.",
      "Si hay fuego, sal primero y llama al 116.",
    ],
    sourceName: "Bomberos y Ministerio del Interior",
    sourceUrl:
      "https://www.gob.pe/institucion/mininter/noticias/678926-navidad-y-ano-nuevo-evite-incendios-y-accidentes-de-transito-con-estos-consejos-de-los-bomberos",
    sourceDate: "2022-12-11",
  },
  {
    id: "fiestas",
    title: "Celebra y vuelve a casa",
    summary: "Navidad, Año Nuevo y fiestas del barrio.",
    themes: ["prevencion", "transito"],
    steps: [
      "Si vas a beber, no conduzcas auto ni moto.",
      "Acuerda antes cómo volverás a casa: en estas fechas hay más choques y atropellos.",
      "La pirotecnia, solo en puntos de venta autorizados y lejos de menores.",
      "Guarda en el celular el 105, el 106 y el 116.",
    ],
    sourceName: "Bomberos y Ministerio del Interior",
    sourceUrl:
      "https://www.gob.pe/institucion/mininter/noticias/678926-navidad-y-ano-nuevo-evite-incendios-y-accidentes-de-transito-con-estos-consejos-de-los-bomberos",
    sourceDate: "2022-12-11",
  },
  {
    id: "violencia",
    title: "Violencia en la familia",
    summary: "Puedes pedir ayuda por ti o por otra persona.",
    themes: ["violencia"],
    steps: [
      "Con peligro inmediato, llama al 105.",
      "La Línea 100 orienta gratis, en reserva y a toda hora.",
      "Atiende en español, quechua y aimara.",
      "Si no puedes hablar, usa el Chat 100 del Ministerio de la Mujer.",
    ],
    sourceName: "Ministerio de la Mujer",
    sourceUrl:
      "https://www.gob.pe/institucion/mimp/noticias/1244703-mimp-recuerda-que-la-linea-100-brinda-atencion-gratuita-y-confidencial-las-24-horas",
    sourceDate: "2025-09-11",
  },
  {
    id: "desaparicion",
    title: "Si una persona desaparece",
    summary: "No hay que esperar 24 horas para denunciar.",
    themes: ["desapariciones"],
    steps: [
      "Acude de inmediato a cualquier comisaría. Atienden a toda hora.",
      "Puede denunciar cualquier persona, no solo la familia.",
      "Lleva sus datos y, si tienes, una foto actual.",
      "La Policía debe emitir una Nota de Alerta.",
      "Si no reciben la denuncia, llama al 1818.",
    ],
    sourceName: "Ministerio del Interior",
    sourceUrl: "https://www.gob.pe/84647-denunciar-la-desaparicion-de-una-persona",
    sourceDate: "2025-05-26",
  },
  {
    id: "lluvias",
    title: "Lluvias, huaicos e inundaciones",
    summary: "Prepárate antes y no cruces el agua.",
    themes: ["desastres", "emergencias"],
    steps: [
      "Acuerda con tu familia un plan y una zona segura.",
      "Ten lista una mochila de emergencia.",
      "Limpia canaletas y desagües, y refuerza el techo.",
      "No cruces ríos, quebradas ni zonas inundadas, tampoco en vehículo.",
      "Aléjate de laderas y cables. No te detengas a grabar.",
    ],
    sourceName: "INDECI",
    sourceUrl:
      "https://www.gob.pe/institucion/indeci/noticias/838989-indeci-recomienda-medidas-de-preparacion-ante-lluvias-intensas-y-peligros-asociados",
    sourceDate: "2023-09-25",
  },
];

/** Qué clase de información es. Nunca se llama «alerta» a algo sin respaldo oficial. */
export type SecurityLevel = "advice" | "statement" | "alert" | "citizen" | "news";
export const levelNames: Record<SecurityLevel, string> = {
  advice: "Consejo preventivo",
  statement: "Comunicado oficial",
  alert: "Alerta institucional",
  citizen: "Reporte ciudadano no verificado por una autoridad",
  news: "Información verificada",
};

export function securityLevel(item: CityItem): SecurityLevel {
  if (item.type === "community" || item.news?.fromCitizens) return "citizen";
  const official = item.tag === "Fuente oficial";
  if (official && item.tags?.includes(ALERT_TAG)) return "alert";
  if (item.kind === "Guía") return "advice";
  return official ? "statement" : "news";
}

export function itemThemes(item: CityItem): SecurityTheme[] {
  if (item.community) {
    const theme = securityTopics[item.community.topicSlug ?? ""];
    return theme ? [theme] : [];
  }
  return (item.tags ?? []).filter(isTheme);
}

const isMatch = (text: string, query: string) =>
  normalizeText(text).includes(normalizeText(query.trim()));

export const filterGuides = (theme: SecurityTheme | undefined, query: string) =>
  securityGuides.filter(
    (guide) =>
      (!theme || guide.themes.includes(theme)) &&
      isMatch([guide.title, guide.summary, ...guide.steps].join(" "), query),
  );

/** Lo publicado de Seguridad, separado por secciones. */
export function filterSecurity(
  items: CityItem[],
  filters: { theme?: SecurityTheme | undefined; district?: string | undefined; query: string },
) {
  const matches = items.filter(
    (item) =>
      item.category === SECURITY &&
      // Lo de toda la ciudad vale para cualquier distrito.
      (!filters.district || item.district === null || item.district === filters.district) &&
      isMatch([item.title, item.summary, item.district, item.source.name].join(" "), filters.query),
  );
  const themed = matches.filter(
    (item) => !filters.theme || itemThemes(item).includes(filters.theme),
  );
  const news = themed.filter(({ type }) => type === "publication");
  const isCampaign = (item: CityItem) => itemThemes(item).includes("campanas");
  const order: SecurityLevel[] = ["alert", "statement", "news", "citizen", "advice"];
  return {
    // Un contacto no tiene tema: al elegir uno, no se mezcla con lo que se busca.
    contacts: filters.theme ? [] : matches.filter(({ type }) => type === "service"),
    campaigns: news.filter(isCampaign),
    advice: news.filter((item) => !isCampaign(item) && securityLevel(item) === "advice"),
    notices: news
      .filter((item) => !isCampaign(item) && securityLevel(item) !== "advice")
      .sort((a, b) => order.indexOf(securityLevel(a)) - order.indexOf(securityLevel(b))),
    reports: themed.filter(({ type }) => type === "community"),
    others: themed.filter(({ type }) => type === "event" || type === "place"),
  };
}
