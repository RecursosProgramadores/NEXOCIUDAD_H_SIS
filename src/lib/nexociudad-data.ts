export type District = "Huánuco" | "Amarilis" | "Pillco Marca";

export type CityCategory = {
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  group: string;
  icon: string;
};

export const districts: District[] = ["Huánuco", "Amarilis", "Pillco Marca"];

export const categories: CityCategory[] = [
  {
    slug: "noticias",
    title: "Noticias y actualidad",
    shortTitle: "Noticias",
    description: "Historias, novedades y temas que importan en Huánuco.",
    group: "Ciudad",
    icon: "newspaper",
  },
  {
    slug: "alertas",
    title: "Alertas y emergencias",
    shortTitle: "Alertas",
    description:
      "Avisos oficiales y actualizaciones importantes para proteger a la comunidad de Huánuco.",
    group: "Ciudad",
    icon: "siren",
  },
  {
    slug: "transito",
    title: "Tránsito y movilidad",
    shortTitle: "Tránsito",
    description: "Información ciudadana sobre movilidad y vías.",
    group: "Ciudad",
    icon: "route",
  },
  {
    slug: "obras",
    title: "Obras públicas",
    shortTitle: "Obras",
    description: "Proyectos, trabajos y mejoras en los espacios públicos.",
    group: "Ciudad",
    icon: "construction",
  },
  {
    slug: "agua",
    title: "Agua y saneamiento",
    shortTitle: "Agua",
    description: "Avisos, orientación y novedades sobre agua y saneamiento.",
    group: "Servicios",
    icon: "droplets",
  },
  {
    slug: "electricidad",
    title: "Electricidad y alumbrado",
    shortTitle: "Electricidad",
    description: "Información sobre energía, iluminación y servicios eléctricos.",
    group: "Servicios",
    icon: "zap",
  },
  {
    slug: "clima",
    title: "Clima y medioambiente",
    shortTitle: "Clima",
    description: "Información ambiental y orientación meteorológica.",
    group: "Servicios",
    icon: "cloud-sun",
  },
  {
    slug: "eventos",
    title: "Eventos y cultura",
    shortTitle: "Eventos",
    description: "Encuentros, cultura y actividades para compartir.",
    group: "Comunidad",
    icon: "calendar-days",
  },
  {
    slug: "salud",
    title: "Salud y bienestar",
    shortTitle: "Salud",
    description: "Campañas, prevención y recursos de bienestar.",
    group: "Comunidad",
    icon: "heart-pulse",
  },
  {
    slug: "educacion",
    title: "Educación y capacitación",
    shortTitle: "Educación",
    description: "Aprendizaje, convocatorias y oportunidades educativas.",
    group: "Comunidad",
    icon: "graduation-cap",
  },
  {
    slug: "seguridad",
    title: "Seguridad ciudadana",
    shortTitle: "Seguridad",
    description: "Prevención y orientación para una comunidad más segura.",
    group: "Ciudad",
    icon: "shield-check",
  },
  {
    slug: "tramites",
    title: "Trámites e instituciones",
    shortTitle: "Trámites",
    description: "Guías para encontrar servicios y entidades de la ciudad.",
    group: "Servicios",
    icon: "landmark",
  },
  {
    slug: "comercio",
    title: "Comercio y negocios",
    shortTitle: "Negocios",
    description: "Negocios verificados de Huánuco: dónde están, cuándo abren y cómo contactarlos.",
    group: "Guías",
    icon: "store",
  },
  {
    slug: "empleos",
    title: "Empleos y oportunidades",
    shortTitle: "Empleos",
    description: "Convocatorias, prácticas y nuevas oportunidades.",
    group: "Guías",
    icon: "briefcase-business",
  },
  {
    slug: "turismo",
    title: "Turismo y lugares",
    shortTitle: "Turismo",
    description: "Lugares, sabores y experiencias de Huánuco.",
    group: "Guías",
    icon: "map-pin",
  },
  {
    slug: "comunidad",
    title: "Comunidad y reportes",
    shortTitle: "Comunidad",
    description: "Ideas y reportes ciudadanos para cuidar el barrio.",
    group: "Comunidad",
    icon: "messages-square",
  },
];

export function getCategory(slug: string) {
  return categories.find((category) => category.slug === slug);
}

/** Texto comparable: sin mayúsculas ni tildes, para que "transito" encuentre "Tránsito". */
export function normalizeText(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
