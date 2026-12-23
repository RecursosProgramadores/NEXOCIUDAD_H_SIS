// Lo que leen los buscadores: metadatos, dirección canónica y datos estructurados.
// Regla: aquí no se inventa nada. Si un dato no está publicado, no sale en el JSON-LD.
import type { CityItem } from "@/lib/city-content";
import type { CultureItem } from "@/lib/culture";
import { localCatalogs } from "@/lib/nexociudad-api";

export const SITE_NAME = "NexoCiudad";
/** Dirección oficial. `VITE_SITE_URL` solo hace falta para probar con otra. */
export const siteUrl = (
  String(import.meta.env["VITE_SITE_URL"] ?? "") || "https://nexociudad.com"
).replace(/\/+$/, "");
export const absolute = (path: string) => (/^https?:/.test(path) ? path : `${siteUrl}${path}`);

const SHARE_IMAGE = {
  url: "/compartir.jpg",
  alt: "Vista de la ciudad de Huánuco con el logotipo de NexoCiudad",
};

export type Crumb = { name: string; path: string };
type Node = Record<string, unknown>;
type PageHead = {
  title: string;
  description: string;
  /** Sin filtros ni búsquedas: cada página tiene una sola dirección. */
  path: string;
  type?: "website" | "article";
  image?: { url: string; alt: string } | null | undefined;
  published?: string | undefined;
  modified?: string | undefined;
  /** Desde la primera sección hasta esta página. «Inicio» se añade solo. */
  crumbs?: Crumb[];
  nodes?: Node[];
  noindex?: boolean;
};

/** `<` se escapa: ningún texto publicado puede cerrar la etiqueta. */
export const jsonLd = (nodes: Node[]) =>
  JSON.stringify({ "@context": "https://schema.org", "@graph": nodes }).replaceAll("<", "\\u003c");

export function pageHead(page: PageHead) {
  const url = absolute(page.path);
  const image = page.image ?? SHARE_IMAGE;
  const nodes = [
    ...(page.nodes ?? []),
    ...(page.crumbs?.length ? [breadcrumbNode(page.crumbs)] : []),
  ];
  return {
    meta: [
      { title: page.title },
      { name: "description", content: page.description },
      ...(page.noindex ? [{ name: "robots", content: "noindex, follow" }] : []),
      { property: "og:title", content: page.title },
      { property: "og:description", content: page.description },
      { property: "og:type", content: page.type ?? "website" },
      { property: "og:url", content: url },
      { property: "og:image", content: absolute(image.url) },
      { property: "og:image:alt", content: image.alt },
      ...(page.published ? [{ property: "article:published_time", content: page.published }] : []),
      ...(page.modified ? [{ property: "article:modified_time", content: page.modified }] : []),
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: page.title },
      { name: "twitter:description", content: page.description },
      { name: "twitter:image", content: absolute(image.url) },
      { name: "twitter:image:alt", content: image.alt },
    ],
    links: [{ rel: "canonical", href: url }],
    scripts: nodes.length ? [{ type: "application/ld+json", children: jsonLd(nodes) }] : [],
  };
}

export const organizationNode: Node = {
  "@type": "Organization",
  "@id": `${siteUrl}/#organizacion`,
  name: SITE_NAME,
  url: `${siteUrl}/`,
  logo: absolute("/nexociudad-mark.svg"),
  areaServed: { "@type": "City", name: "Huánuco" },
};

export const websiteNode: Node = {
  "@type": "WebSite",
  "@id": `${siteUrl}/#sitio`,
  name: SITE_NAME,
  url: `${siteUrl}/`,
  inLanguage: "es-PE",
  publisher: { "@id": `${siteUrl}/#organizacion` },
};

export const breadcrumbNode = (crumbs: Crumb[]): Node => ({
  "@type": "BreadcrumbList",
  itemListElement: [{ name: "Inicio", path: "/" }, ...crumbs].map(({ name, path }, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name,
    item: absolute(path),
  })),
});

const itemPaths = {
  publication: "publicacion",
  event: "evento",
  service: "servicio",
  place: "lugar",
  closure: "cierre",
  community: "comunidad",
} as const;
export const itemPath = (item: Pick<CityItem, "type" | "ref">) =>
  `/${itemPaths[item.type]}/${item.ref}`;

export function sectionCrumb(slug: string): Crumb {
  const category = localCatalogs().categories.find((one) => one.slug === slug);
  return category
    ? { name: category.shortTitle, path: `/categoria/${category.slug}` }
    : { name: "Explorar", path: "/explorar" };
}

/** Una noticia cuelga de Noticias, sea cual sea su categoría. */
export const itemCrumbs = (item: CityItem): Crumb[] => [
  sectionCrumb(
    item.news?.isNews ? "noticias" : item.type === "community" ? "comunidad" : item.category,
  ),
  { name: item.title, path: itemPath(item) },
];

export const cultureCrumbs = (item: Pick<CultureItem, "slug" | "name" | "negritos">): Crumb[] => [
  item.negritos
    ? { name: "Ruta de los Negritos", path: "/ruta-negritos" }
    : sectionCrumb("eventos"),
  { name: item.name, path: `/cultura/${item.slug}` },
];

const address = (street: string | null | undefined, district: string | null | undefined): Node => ({
  "@type": "PostalAddress",
  ...(street ? { streetAddress: street } : {}),
  ...(district ? { addressLocality: district } : {}),
  addressRegion: "Huánuco",
  addressCountry: "PE",
});
const geo = (point: readonly [number, number] | null): Node =>
  point ? { geo: { "@type": "GeoCoordinates", latitude: point[0], longitude: point[1] } } : {};

/** Noticia, aviso, obra o alerta. Solo lo periodístico se declara como noticia. */
function articleNode(item: CityItem, news: NonNullable<CityItem["news"]>): Node {
  return {
    "@type": news.isNews ? "NewsArticle" : "Article",
    headline: item.title,
    description: item.summary,
    datePublished: news.publishedAt,
    dateModified: news.editedAt ?? news.publishedAt,
    ...(item.until ? { expires: item.until } : {}),
    inLanguage: "es-PE",
    ...(news.image ? { image: [absolute(news.image.url)] } : {}),
    author: { "@type": "Organization", name: news.byline ?? SITE_NAME, url: `${siteUrl}/` },
    publisher: organizationNode,
    mainEntityOfPage: absolute(itemPath(item)),
    ...(item.source.url ? { isBasedOn: item.source.url } : {}),
    contentLocation: { "@type": "Place", name: item.district ?? "Huánuco" },
  };
}

/** Un evento con la fecha por confirmar no se declara: el buscador la daría por cierta. */
function eventNode(item: CityItem, agenda: NonNullable<CityItem["agenda"]>): Node | undefined {
  if (agenda.confirmation === "pending_confirmation") return undefined;
  const day = (moment: string) => {
    // Perú no cambia de hora: siempre -05:00.
    const local = new Date(Date.parse(moment) - 5 * 3_600_000).toISOString();
    return agenda.allDay ? local.slice(0, 10) : `${local.slice(0, 19)}-05:00`;
  };
  const place = agenda.venue ?? agenda.startPoint;
  return {
    "@type": "Event",
    name: item.title,
    description: item.summary,
    startDate: day(agenda.startsAt),
    ...(agenda.endsAt ? { endDate: day(agenda.endsAt) } : {}),
    eventStatus: `https://schema.org/${agenda.cancelled ? "EventCancelled" : "EventScheduled"}`,
    location: {
      "@type": "Place",
      name: place ?? item.district ?? "Huánuco",
      address: address(place, item.district),
      ...geo(agenda.start),
    },
    ...(agenda.organizer ? { organizer: { "@type": "Organization", name: agenda.organizer } } : {}),
    ...(agenda.image ? { image: [absolute(agenda.image.url)] } : {}),
    url: absolute(itemPath(item)),
  };
}

function placeNode(item: CityItem): Node {
  const info = item.institution ?? item.facility ?? item.business;
  const image = item.tourism?.image ?? info?.image ?? item.school?.image;
  const site =
    item.institution?.officialUrl ?? item.facility?.officialUrl ?? item.business?.website;
  return {
    "@type": item.tourism ? "TouristAttraction" : item.business ? "LocalBusiness" : "Place",
    name: item.title,
    description: item.summary,
    url: absolute(itemPath(item)),
    address: address(info?.address, item.district),
    ...geo(item.point),
    ...(info?.phone ? { telephone: info.phone } : {}),
    ...(image ? { image: [absolute(image.url)] } : {}),
    ...(site ? { sameAs: [site] } : {}),
  };
}

export function itemNodes(item: CityItem): Node[] {
  if (item.news) return [articleNode(item, item.news)];
  if (item.agenda) return [eventNode(item, item.agenda)].filter((node) => node !== undefined);
  return item.type === "place" ? [placeNode(item)] : [];
}
