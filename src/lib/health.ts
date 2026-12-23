// Salud: teléfonos, orientación preventiva, campañas y directorio de establecimientos.
//
// Los teléfonos y la orientación van en el código para verse aunque falle la base. Las campañas y
// los establecimientos los publica el equipo desde el panel. NexoCiudad no diagnostica ni receta.
import { queryOptions, type QueryClient } from "@tanstack/react-query";

import { facilityNames, fetchFacilities, type CityItem } from "@/lib/city-content";
import type { HealthPhotoId } from "@/lib/health-photos";
import { normalizeText } from "@/lib/nexociudad-data";

export const HEALTH = "salud";
export const HEALTH_CHECKED_ON = "2026-12-22";
/** Lo que la fuente no dice, no se supone. */
export const ASK_INSTITUTION = "Consultar con la institución responsable";

export type HealthPhone = {
  number: string;
  href: string;
  name: string;
  use: string;
  detail: string;
  sourceName: string;
  sourceUrl: string;
};

const pnp = "https://www.gob.pe/institucion/pnp/contacto-y-numeros-de-emergencias";

export const emergencyPhones: HealthPhone[] = [
  {
    number: "106",
    href: "tel:106",
    name: "SAMU",
    use: "Urgencias médicas",
    detail: "Según cobertura. Huánuco está incluida.",
    sourceName: "Gob.pe",
    sourceUrl: "https://www.gob.pe/547-telefonos-de-emergencia",
  },
  {
    number: "116",
    href: "tel:116",
    name: "Bomberos",
    use: "Accidentes, incendios y rescates",
    detail: "Todo el Perú.",
    sourceName: "Policía Nacional",
    sourceUrl: pnp,
  },
  {
    number: "105",
    href: "tel:105",
    name: "Policía Nacional",
    use: "Violencia o peligro",
    detail: "Todo el Perú.",
    sourceName: "Policía Nacional",
    sourceUrl: pnp,
  },
];

/** No son de emergencia: orientan o dan citas. */
export const guidancePhones: HealthPhone[] = [
  {
    number: "113",
    href: "tel:113",
    name: "Línea 113 del Minsa",
    use: "Orientación en salud. Opción 5: salud mental",
    detail: "Gratuita, las 24 horas.",
    sourceName: "Ministerio de Salud",
    sourceUrl: "https://www.gob.pe/institucion/minsa/contacto-y-numeros-de-emergencias",
  },
  {
    number: "(062) 59-1000",
    href: "tel:062591000",
    name: "EsSalud en Línea Huánuco",
    use: "Citas para personas aseguradas",
    detail: "Todos los días, de 6:00 a 22:00.",
    sourceName: "EsSalud",
    sourceUrl: "https://www.essalud.gob.pe/essalud-en-linea/",
  },
];

export const healthThemes = {
  vacunacion: "Vacunación",
  dengue: "Dengue",
  "salud-mental": "Salud mental",
  materna: "Salud materna",
  infantil: "Salud infantil",
  nutricion: "Nutrición",
  ambiental: "Salud ambiental",
  estacionales: "Enfermedades estacionales",
  jornadas: "Jornadas médicas",
  bienestar: "Bienestar",
  citas: "Citas y EsSalud",
  comunicados: "Comunicados",
} as const;
export type HealthTheme = keyof typeof healthThemes;
export const isHealthTheme = (value: string | null | undefined): value is HealthTheme =>
  typeof value === "string" && Object.hasOwn(healthThemes, value);

/** Temas que puede llevar una campaña. La base admite los mismos. */
export const campaignThemes = Object.fromEntries(
  Object.entries(healthThemes).filter(([theme]) => theme !== "citas" && theme !== "comunicados"),
);

export type HealthFilters = { tema?: string | undefined; distrito?: string | undefined };

export type NationalCampaign = {
  photo: HealthPhotoId;
  title: string;
  summary: string;
  audience: string;
  themes: HealthTheme[];
  url: string;
};

/** Campañas permanentes del Minsa. Sus páginas no dan fechas ni puntos para Huánuco. */
export const nationalCampaigns: NationalCampaign[] = [
  {
    photo: "campana-vacunacion",
    title: "Lo vacuno, lo protejo",
    summary: "Vacunas gratuitas del esquema nacional, durante todo el año.",
    audience: "Todas las edades, según el esquema",
    themes: ["vacunacion", "infantil"],
    url: "https://www.gob.pe/institucion/minsa/campa%C3%B1as/13215-campana-nacional-de-vacunacion",
  },
  {
    photo: "campana-dengue",
    title: "Prevención y control del dengue",
    summary: "Señales de alarma, criaderos y vacunación en zonas priorizadas.",
    audience: "Vacuna: de 6 a 20 años, solo en zonas priorizadas",
    themes: ["dengue", "ambiental", "vacunacion"],
    url: "https://www.gob.pe/institucion/minsa/campa%C3%B1as/8255-prevencion-y-control-del-dengue",
  },
  {
    photo: "campana-anemia",
    title: "Prevención y control de la anemia",
    summary: "Descarte y suplementos en los establecimientos públicos.",
    audience: "Niñas, niños y gestantes",
    themes: ["nutricion", "infantil", "materna"],
    url: "https://www.gob.pe/institucion/minsa/campa%C3%B1as/9617-prevencion-y-control-de-la-anemia",
  },
];

export type HealthGuide = {
  /** También nombra su foto. */
  id: HealthPhotoId;
  title: string;
  summary: string;
  themes: HealthTheme[];
  steps: string[];
  /** Cuándo buscar atención, si la fuente lo dice. */
  seekCare: string | null;
  sourceName: string;
  sourceUrl: string;
  /** `null` si la fuente no lleva fecha. */
  sourceDate: string | null;
};

/** Redacción propia a partir de la fuente enlazada. Sin dosis ni tratamientos. */
export const healthGuides: HealthGuide[] = [
  {
    id: "dengue",
    title: "Dengue: corta el criadero",
    summary: "El zancudo se cría en el agua acumulada en casa.",
    themes: ["dengue", "ambiental", "estacionales"],
    steps: [
      "Lava, cepilla y tapa bien los depósitos de agua.",
      "Cambia el agua de los floreros por arena húmeda.",
      "Bota llantas, botellas y latas que junten lluvia.",
      "Deja entrar a las brigadas de salud identificadas.",
      "No te automediques: algunos analgésicos pueden agravar un sangrado.",
    ],
    seekCare:
      "Ve de inmediato si hay fiebre alta con dolor abdominal intenso, vómitos que no paran, sangrado, mucha somnolencia o dificultad para respirar.",
    sourceName: "Ministerio de Salud",
    sourceUrl:
      "https://www.gob.pe/institucion/minsa/campa%C3%B1as/8255-prevencion-y-control-del-dengue",
    sourceDate: null,
  },
  {
    id: "vacunas",
    title: "Vacunas al día",
    summary: "Son gratuitas y se aplican todo el año.",
    themes: ["vacunacion", "infantil"],
    steps: [
      "Revisa el carné de vacunación de tus hijas e hijos.",
      "Si falta una dosis, acude a tu establecimiento de salud.",
      "Contra el sarampión son dos dosis: a los 12 y a los 18 meses.",
      "Puedes consultar tus vacunas en el Carné Digital del Minsa.",
    ],
    seekCare: null,
    sourceName: "Ministerio de Salud",
    sourceUrl:
      "https://www.gob.pe/institucion/minsa/noticias/1394190-vacunarse-es-proteger-la-vida-minsa-hace-llamado-a-completar-el-esquema-de-inmunizacion",
    sourceDate: "2026-05-19",
  },
  {
    id: "salud-mental",
    title: "Hablar también es cuidarse",
    summary: "Hay psicólogos que escuchan a toda hora, gratis.",
    themes: ["salud-mental", "bienestar"],
    steps: [
      "Llama a la Línea 113 y marca la opción 5.",
      "Puedes llamar por ti o para saber cómo acompañar a alguien.",
      "Para una atención presencial, empieza por tu establecimiento de salud.",
      "Si hace falta, te derivan a un centro de salud mental comunitario.",
    ],
    seekCare:
      "Si hay peligro inmediato para ti o para otra persona, llama al 106 o acude a emergencias.",
    sourceName: "Ministerio de Salud",
    sourceUrl:
      "https://www.gob.pe/institucion/minsa/noticias/1441817-psicologos-de-la-linea-113-del-ministerio-de-salud-orienta-y-acompanan-a-personas-en-situaciones-de-crisis-las-24-horas-del-dia",
    sourceDate: "2026-09-09",
  },
  {
    id: "embarazo",
    title: "Embarazo con controles",
    summary: "Empieza la atención prenatal lo antes posible.",
    themes: ["materna"],
    steps: [
      "Ten como mínimo seis atenciones prenatales.",
      "Pide tu plan de parto: dónde será y cómo llegarás.",
      "Pregunta a qué lugar ir si aparece una señal de alarma.",
      "Para el parto, lleva documento, tarjeta de control y plan de parto.",
      "Puedes estar en compañía de un familiar, si las condiciones lo permiten.",
    ],
    seekCare:
      "Después del parto, ve de inmediato si hay fiebre, ardor al orinar, sangrado con mal olor o pus en la herida.",
    sourceName: "Gob.pe, Ministerio de Salud",
    sourceUrl: "https://www.gob.pe/33919-recomendaciones-para-una-maternidad-saludable",
    sourceDate: "2024-05-17",
  },
  {
    id: "anemia",
    title: "Hierro en la mesa",
    summary: "Ideas sencillas para prevenir la anemia infantil.",
    themes: ["nutricion", "infantil"],
    steps: [
      "Sirve alimentos ricos en hierro de 3 a 4 veces por semana.",
      "Sangrecita, bazo, hígado y pescados oscuros son buenas opciones.",
      "Acompáñalos con frutas o verduras que tengan vitamina C.",
      "Evita café, infusiones y gaseosas durante la comida.",
    ],
    seekCare:
      "Pide un descarte si notas palidez, mucho cansancio, sueño inusual o falta de apetito.",
    sourceName: "Ministerio de Salud",
    sourceUrl:
      "https://www.gob.pe/institucion/minsa/noticias/1412280-minsa-recomienda-el-consumo-de-alimentos-ricos-en-hierro-para-combatir-la-anemia-infantil",
    sourceDate: "2026-06-26",
  },
  {
    id: "respiratorias",
    title: "Tos y resfríos en la niñez",
    summary: "Con los cambios de clima, estas medidas evitan contagios.",
    themes: ["estacionales", "infantil"],
    steps: [
      "Mantén al día las vacunas, también la de la influenza.",
      "Enseña a lavarse las manos seguido.",
      "Cubre la boca con el codo o un pañuelo al toser.",
      "Evita el humo de tabaco y los lugares cerrados con mucha gente.",
      "Si está enfermo, mejor que no vaya al colegio.",
    ],
    seekCare:
      "Consulta si la fiebre pasa de 38 °C, si los síntomas vuelven tras mejorar o si cuesta respirar.",
    sourceName: "Ministerio de Salud",
    sourceUrl:
      "https://www.gob.pe/institucion/minsa/noticias/1156629-minsa-alerta-sobre-enfermedades-respiratorias-que-afectan-con-mayor-frecuencia-a-ninos-y-ninas-durante-cambio-de-clima",
    sourceDate: "2025-04-27",
  },
  {
    id: "inundacion",
    title: "Agua y barro después de la lluvia",
    summary: "El agua estancada puede transmitir leptospirosis.",
    themes: ["ambiental", "estacionales"],
    steps: [
      "Evita pisar agua estancada o barro sin protección.",
      "Si tienes que entrar, usa botas de jebe.",
      "Lávate las manos seguido y lava bien los alimentos.",
      "Toma agua hervida.",
    ],
    seekCare:
      "Acude si después aparece fiebre alta con dolor de cabeza o muscular fuerte. No te automediques.",
    sourceName: "Ministerio de Salud",
    sourceUrl:
      "https://www.gob.pe/institucion/minsa/noticias/1431099-paso-a-paso-ministerio-de-salud-brinda-recomendaciones-como-actuar-para-protegernos-del-dengue-y-la-leptospirosis",
    sourceDate: "2026-08-17",
  },
  {
    id: "habitos",
    title: "Hábitos que cuidan a toda la familia",
    summary: "Pequeños cambios diarios, sin dietas milagro.",
    themes: ["bienestar", "nutricion"],
    steps: [
      "Come frutas, verduras y menestras todos los días.",
      "Reduce los ultraprocesados con mucha azúcar, sal o grasa.",
      "Muévete al menos 30 minutos al día.",
      "Duerme bien y con horarios parecidos.",
      "Hazte controles preventivos aunque te sientas bien.",
    ],
    seekCare: null,
    sourceName: "Ministerio de Salud",
    sourceUrl:
      "https://www.gob.pe/institucion/minsa/noticias/1407837-dia-del-padre-el-autocuidado-la-alimentacion-saludable-y-la-prevencion-son-claves-para-proteger-a-toda-la-familia",
    sourceDate: "2026-06-17",
  },
  {
    id: "cita-essalud",
    title: "Prepara tu cita en EsSalud",
    summary: "Para personas con el seguro activo.",
    themes: ["citas"],
    steps: [
      "Comprueba qué centro te toca en «¿Dónde me atiendo?», de EsSalud.",
      "Pide la cita por internet, por teléfono o en el módulo de admisión.",
      "En Huánuco, el teléfono es (062) 59-1000.",
      "Lleva tu documento de identidad.",
      "Anota la fecha, la hora y el nombre de quien te atenderá.",
    ],
    seekCare: null,
    sourceName: "Gob.pe, EsSalud",
    sourceUrl: "https://www.gob.pe/277",
    sourceDate: null,
  },
];

/** De mayor a menor capacidad: así se ordena el directorio. */
const facilityOrder = Object.keys(facilityNames);

/** Van aparte del contenido general: son cientos y no deben cargar la portada. */
export const facilitiesQuery = queryOptions({
  queryKey: ["health-facilities"],
  queryFn: async () => (await fetchFacilities()).filter(({ facility }) => facility),
  staleTime: 10 * 60_000,
});
export type LoadedFacilities = { items: CityItem[]; loadedAt: number } | undefined;

export async function loadFacilities(queryClient: QueryClient): Promise<LoadedFacilities> {
  try {
    const items = await queryClient.ensureQueryData(facilitiesQuery);
    const state = queryClient.getQueryState(facilitiesQuery.queryKey);
    return { items, loadedAt: state?.dataUpdatedAt ?? 0 };
  } catch {
    return undefined;
  }
}

const matches = (parts: (string | null | undefined)[], query: string) => {
  const text = normalizeText(parts.filter(Boolean).join(" "));
  // Cada palabra por separado: «salud amarilis» encuentra «Centro de Salud… Amarilis».
  return normalizeText(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
};

export type HealthSearch = {
  theme?: HealthTheme | undefined;
  /** Slug del distrito. */
  district?: string | undefined;
  districtName?: string | undefined;
  query: string;
};

export const filterGuides = ({ theme, query }: HealthSearch) =>
  healthGuides.filter(
    (guide) =>
      (!theme || guide.themes.includes(theme)) &&
      matches([guide.title, guide.summary, ...guide.steps, guide.seekCare], query),
  );

export const filterNational = ({ theme, query }: HealthSearch) =>
  nationalCampaigns.filter(
    (item) =>
      (!theme || item.themes.includes(theme)) &&
      matches([item.title, item.summary, item.audience], query),
  );

export function filterFacilities(
  items: CityItem[],
  { district, query, kind }: HealthSearch & { kind?: string | undefined },
) {
  // La provincia de Huánuco va antes: ahí vive la mayoría de quien lee.
  const far = (item: CityItem) => (item.facility?.province === "Huánuco" ? 0 : 1);
  const rank = (item: CityItem) => facilityOrder.indexOf(item.facility?.type ?? "");
  return items
    .filter(
      (item) =>
        item.facility &&
        (!district || item.facility.districtSlug === district) &&
        (!kind || item.facility.type === kind) &&
        matches(
          [
            item.title,
            item.district,
            item.facility.province,
            item.facility.operator,
            item.facility.address,
            item.kind,
          ],
          query,
        ),
    )
    .sort((a, b) => rank(a) - rank(b) || far(a) - far(b) || a.title.localeCompare(b.title, "es"));
}

/** Distritos con establecimientos, agrupados por provincia. */
export function facilityDistricts(items: CityItem[]) {
  const provinces = new Map<string, Map<string, string>>();
  for (const { facility, district } of items) {
    if (!facility?.province || !facility.districtSlug || !district) continue;
    const list = provinces.get(facility.province) ?? new Map<string, string>();
    provinces.set(facility.province, list.set(facility.districtSlug, district));
  }
  const byName = (a: string, b: string) => a.localeCompare(b, "es");
  return [...provinces]
    .sort(([a], [b]) => byName(a, b))
    .map(([name, list]) => ({
      name,
      districts: [...list]
        .map(([slug, label]) => ({ slug, name: label }))
        .sort((a, b) => byName(a.name, b.name)),
    }));
}

export const itemThemes = (item: CityItem): HealthTheme[] =>
  [...(item.tags ?? []), item.campaign?.theme].filter(isHealthTheme);

/** Lo publicado de Salud. Lo vencido no llega: la base deja de mostrarlo. */
export function filterHealth(items: CityItem[], search: HealthSearch, now: number) {
  const found = items.filter(
    (item) =>
      item.category === HEALTH &&
      !item.facility &&
      (!search.districtName || item.district === null || item.district === search.districtName) &&
      (item.until === null || Date.parse(item.until) > now) &&
      (!search.theme || itemThemes(item).includes(search.theme)) &&
      matches([item.title, item.summary, item.district, item.source.name], search.query),
  );
  const posts = found.filter(({ type }) => type === "publication");
  return {
    campaigns: found.filter(({ type }) => type === "event"),
    advice: posts.filter(({ kind }) => kind === "Guía"),
    notices: posts.filter(({ kind }) => kind !== "Guía"),
    contacts: found.filter(({ type }) => type === "service"),
    community: found.filter(({ type }) => type === "community"),
  };
}
