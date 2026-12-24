// Noticias: publicaciones editoriales y de comunidad, de cualquier categoría de la ciudad.
import { queryOptions, type QueryClient } from "@tanstack/react-query";

import { fetchNews, filterByDistrict, type CityItem, type NewsInfo } from "@/lib/city-content";
import { ALL_DISTRICTS } from "@/lib/district-choice";
import { normalizeText } from "@/lib/nexociudad-data";

export type NewsItem = CityItem & { news: NewsInfo };

/** Temas de Noticias. Se apoyan en las categorías que ya existen: no hay una lista aparte. */
export const newsTopics: Record<string, string> = {
  noticias: "Ciudad",
  comunidad: "Comunidad",
  obras: "Obras",
  transito: "Tránsito",
  agua: "Agua",
  educacion: "Educación",
  salud: "Salud",
  seguridad: "Seguridad",
  comercio: "Economía",
  eventos: "Cultura",
  turismo: "Turismo",
  clima: "Ambiente",
  alertas: "Alertas",
  tramites: "Instituciones",
};
const otherTopics: Record<string, string> = { electricidad: "Electricidad", empleos: "Empleos" };

export const newsTopic = (slug: string) => newsTopics[slug] ?? otherTopics[slug] ?? "Ciudad";

/** Los 14 temas y, si alguna noticia usa otra categoría, también esa. */
export const topicOptions = (items: NewsItem[]) => [
  ...Object.entries(newsTopics),
  ...Object.entries(otherTopics).filter(([slug]) => items.some((item) => item.category === slug)),
];

export const newsQuery = queryOptions({
  queryKey: ["news"],
  queryFn: async () => (await fetchNews()).filter((item): item is NewsItem => !!item.news),
  staleTime: 60_000,
  // Una noticia que vence deja de mostrarse sin recargar la página.
  refetchInterval: 5 * 60_000,
});

export type LoadedNews = { items: NewsItem[]; loadedAt: number } | undefined;

/** Para los `loader`: si la base falla, la página se muestra igual y avisa del fallo. */
export async function loadNews(queryClient: QueryClient): Promise<LoadedNews> {
  try {
    const items = await queryClient.ensureQueryData(newsQuery);
    return { items, loadedAt: queryClient.getQueryState(["news"])?.dataUpdatedAt ?? 0 };
  } catch {
    return undefined;
  }
}

export type NewsFilters = { q: string; topic: string; district: string };
export const emptyNewsFilters: NewsFilters = { q: "", topic: "", district: ALL_DISTRICTS };
export const isFiltered = (filters: NewsFilters) =>
  filters.q.trim() !== "" || filters.topic !== "" || filters.district !== ALL_DISTRICTS;

export function filterNews(items: NewsItem[], filters: NewsFilters): NewsItem[] {
  const term = normalizeText(filters.q.trim());
  return (filterByDistrict(items, filters.district) as NewsItem[]).filter(
    (item) =>
      (!filters.topic || item.category === filters.topic) &&
      (!term ||
        normalizeText(
          [
            item.title,
            item.summary,
            item.district ?? "toda la ciudad",
            newsTopic(item.category),
            item.source.name,
          ].join(" "),
        ).includes(term)),
  );
}

/** Portada de la sección: lo destacado por el equipo o, si no hay, la más reciente. */
export function splitNews(items: NewsItem[]) {
  const current = items.filter((item) => !item.news.updating);
  const chosen = current
    .filter((item) => item.news.featured !== null)
    .sort((a, b) => (a.news.featured ?? 0) - (b.news.featured ?? 0))
    .slice(0, 3);
  const featured = chosen.length ? chosen : current.slice(0, 1);
  return {
    featured,
    latest: current.filter((item) => !featured.includes(item)),
    updating: items.filter((item) => item.news.updating),
  };
}
