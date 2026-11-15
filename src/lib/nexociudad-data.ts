export type District = "Huánuco" | "Amarilis" | "Pillco Marca";

export type CityCategory = {
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  group: string;
  icon: string;
};

export type CityPost = {
  id: string;
  category: string;
  title: string;
  summary: string;
  district: District;
  published: string;
  status: string;
  kind: "Editorial" | "Comunidad" | "Agenda" | "Guía";
  source: string;
};

export const districts: District[] = ["Huánuco", "Amarilis", "Pillco Marca"];

export const categories: CityCategory[] = [
  { slug: "noticias", title: "Noticias y actualidad", shortTitle: "Noticias", description: "Historias, novedades y temas que importan en Huánuco.", group: "Ciudad", icon: "newspaper" },
  { slug: "alertas", title: "Alertas y emergencias", shortTitle: "Alertas", description: "Avisos y actualizaciones importantes para la comunidad.", group: "Ciudad", icon: "siren" },
  { slug: "transito", title: "Tránsito y movilidad", shortTitle: "Tránsito", description: "Información ciudadana sobre movilidad y vías.", group: "Ciudad", icon: "route" },
  { slug: "obras", title: "Obras públicas", shortTitle: "Obras", description: "Proyectos, trabajos y mejoras en los espacios públicos.", group: "Ciudad", icon: "construction" },
  { slug: "agua", title: "Agua y saneamiento", shortTitle: "Agua", description: "Avisos, orientación y novedades sobre agua y saneamiento.", group: "Servicios", icon: "droplets" },
  { slug: "electricidad", title: "Electricidad y alumbrado", shortTitle: "Electricidad", description: "Información sobre energía, iluminación y servicios eléctricos.", group: "Servicios", icon: "zap" },
  { slug: "clima", title: "Clima y medioambiente", shortTitle: "Clima", description: "Información ambiental y orientación meteorológica.", group: "Servicios", icon: "cloud-sun" },
  { slug: "eventos", title: "Eventos y cultura", shortTitle: "Eventos", description: "Encuentros, cultura y actividades para compartir.", group: "Comunidad", icon: "calendar-days" },
  { slug: "salud", title: "Salud y bienestar", shortTitle: "Salud", description: "Campañas, prevención y recursos de bienestar.", group: "Comunidad", icon: "heart-pulse" },
  { slug: "educacion", title: "Educación y capacitación", shortTitle: "Educación", description: "Aprendizaje, convocatorias y oportunidades educativas.", group: "Comunidad", icon: "graduation-cap" },
  { slug: "seguridad", title: "Seguridad ciudadana", shortTitle: "Seguridad", description: "Prevención y orientación para una comunidad más segura.", group: "Ciudad", icon: "shield-check" },
  { slug: "tramites", title: "Trámites e instituciones", shortTitle: "Trámites", description: "Guías para encontrar servicios y entidades de la ciudad.", group: "Servicios", icon: "landmark" },
  { slug: "comercio", title: "Comercio y negocios", shortTitle: "Negocios", description: "Descubre comercios y servicios locales.", group: "Guías", icon: "store" },
  { slug: "empleos", title: "Empleos y oportunidades", shortTitle: "Empleos", description: "Convocatorias, prácticas y nuevas oportunidades.", group: "Guías", icon: "briefcase-business" },
  { slug: "turismo", title: "Turismo y lugares", shortTitle: "Turismo", description: "Lugares, sabores y experiencias de Huánuco.", group: "Guías", icon: "map-pin" },
  { slug: "comunidad", title: "Comunidad y reportes", shortTitle: "Comunidad", description: "Ideas y reportes ciudadanos para cuidar el barrio.", group: "Comunidad", icon: "messages-square" },
];

export const posts: CityPost[] = [
  { id: "huanuco-voces-locales", category: "noticias", title: "Voces locales: iniciativas que conectan a los barrios", summary: "Un ejemplo editorial sobre proyectos vecinales, cultura y colaboración en la ciudad.", district: "Huánuco", published: "10 nov 2026", status: "Ejemplo editorial", kind: "Editorial", source: "Contenido de demostración" },
  { id: "amarilis-feria-cultural", category: "eventos", title: "Encuentro cultural de barrio", summary: "Ejemplo de una actividad comunitaria para compartir música, artesanía y sabores locales.", district: "Amarilis", published: "12 nov 2026", status: "Próximamente · ejemplo", kind: "Agenda", source: "Evento de demostración" },
  { id: "pillco-rutas-verdes", category: "turismo", title: "Una ruta para descubrir rincones de Pillco Marca", summary: "Guía ilustrativa para recorrer espacios y paisajes de la zona con respeto por el entorno.", district: "Pillco Marca", published: "08 nov 2026", status: "Guía de ejemplo", kind: "Guía", source: "Contenido de demostración" },
  { id: "alerta-preparacion-lluvias", category: "alertas", title: "Preparación vecinal ante lluvias: guía práctica", summary: "Recomendaciones generales de prevención. No es una alerta vigente ni un aviso oficial.", district: "Huánuco", published: "07 nov 2026", status: "Orientación · ejemplo", kind: "Guía", source: "Contenido de demostración" },
  { id: "transito-movilidad-activa", category: "transito", title: "Ideas para una movilidad más amable", summary: "Propuesta editorial de ejemplo sobre desplazamientos seguros y accesibles en la ciudad.", district: "Amarilis", published: "06 nov 2026", status: "Ejemplo editorial", kind: "Editorial", source: "Contenido de demostración" },
  { id: "obras-plaza-comunitaria", category: "obras", title: "Cómo seguir el avance de una obra pública", summary: "Guía de ejemplo para revisar fechas, responsables y fuentes antes de compartir información.", district: "Pillco Marca", published: "05 nov 2026", status: "Guía de ejemplo", kind: "Guía", source: "Contenido de demostración" },
  { id: "agua-uso-responsable", category: "agua", title: "Ideas sencillas para cuidar el agua en casa", summary: "Consejos generales de uso responsable. No informa de cortes ni interrupciones del servicio.", district: "Huánuco", published: "04 nov 2026", status: "Orientación · ejemplo", kind: "Guía", source: "Contenido de demostración" },
  { id: "electricidad-hogar-seguro", category: "electricidad", title: "Recomendaciones para un hogar eléctricamente seguro", summary: "Orientación general de prevención; no corresponde a un aviso de Electrocentro.", district: "Amarilis", published: "03 nov 2026", status: "Orientación · ejemplo", kind: "Guía", source: "Contenido de demostración" },
  { id: "clima-datos-verificados", category: "clima", title: "Cómo reconocer un pronóstico meteorológico oficial", summary: "Consulta siempre la fecha y la fuente. Esta plataforma no muestra pronósticos en vivo.", district: "Huánuco", published: "02 nov 2026", status: "Orientación · ejemplo", kind: "Guía", source: "Contenido de demostración" },
  { id: "salud-feria-bienestar", category: "salud", title: "Bienestar cotidiano: hábitos para una vida activa", summary: "Contenido general de demostración; no reemplaza la orientación de profesionales de salud.", district: "Pillco Marca", published: "01 nov 2026", status: "Ejemplo editorial", kind: "Editorial", source: "Contenido de demostración" },
  { id: "educacion-taller-abierto", category: "educacion", title: "Aprender en comunidad: ideas para un taller abierto", summary: "Ejemplo de convocatoria educativa. No es una beca o vacante real.", district: "Huánuco", published: "31 oct 2026", status: "Convocatoria de ejemplo", kind: "Comunidad", source: "Contenido de demostración" },
  { id: "seguridad-redes-vecinales", category: "seguridad", title: "Redes vecinales y prevención: una guía para organizarse", summary: "Recomendaciones generales de prevención. No sustituye a los servicios de emergencia.", district: "Amarilis", published: "30 oct 2026", status: "Orientación · ejemplo", kind: "Guía", source: "Contenido de demostración" },
  { id: "tramites-guia-directorio", category: "tramites", title: "Antes de iniciar un trámite: verifica requisitos y horarios", summary: "Guía ilustrativa para localizar información directamente en los canales oficiales.", district: "Huánuco", published: "29 oct 2026", status: "Guía de ejemplo", kind: "Guía", source: "Contenido de demostración" },
  { id: "comercio-directorio-barrial", category: "comercio", title: "Directorio barrial: descubre servicios cerca de ti", summary: "Ficha ficticia de demostración. No representa un negocio real ni es publicidad.", district: "Pillco Marca", published: "28 oct 2026", status: "Ficha de ejemplo", kind: "Guía", source: "Contenido de demostración" },
  { id: "empleos-oportunidades-locales", category: "empleos", title: "Oportunidades locales: cómo preparar una postulación", summary: "Consejos generales para buscar empleo; no corresponde a una convocatoria vigente.", district: "Amarilis", published: "27 oct 2026", status: "Orientación · ejemplo", kind: "Guía", source: "Contenido de demostración" },
  { id: "comunidad-cuidemos-plaza", category: "comunidad", title: "Una plaza más limpia empieza con pequeñas acciones", summary: "Ejemplo de iniciativa vecinal; no representa un reporte confirmado.", district: "Huánuco", published: "26 oct 2026", status: "Ejemplo comunitario", kind: "Comunidad", source: "Contenido de demostración" },
];

export function getCategory(slug: string) {
  return categories.find((category) => category.slug === slug);
}

export function getPost(id: string) {
  return posts.find((post) => post.id === id);
}

export function getPostCategory(post: CityPost) {
  return getCategory(post.category);
}

const spanishMonths: Record<string, number> = {
  ene: 0,
  feb: 1,
  mar: 2,
  abr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  ago: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dic: 11,
};

export function getPostDateKey(post: CityPost) {
  const match = /^(\d{1,2})\s+([a-z]{3})\s+(\d{4})$/i.exec(post.published.trim());
  if (!match) return undefined;

  const day = Number(match[1]);
  const month = spanishMonths[match[2].toLowerCase()];
  const year = Number(match[3]);
  if (month === undefined || day < 1 || day > 31) return undefined;

  const date = new Date(Date.UTC(year, month, day));
  if (date.getUTCMonth() !== month || date.getUTCDate() !== day) return undefined;
  return date.toISOString().slice(0, 10);
}

export function filterPostsByDistrict(items: CityPost[], district: District | "Todos") {
  return district === "Todos" ? items : items.filter((post) => post.district === district);
}