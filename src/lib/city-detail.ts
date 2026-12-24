import { notFound } from "@tanstack/react-router";

import { fetchCityItem, type CityItem, type CityItemType } from "@/lib/city-content";
import { itemCrumbs, itemNodes, itemPath, pageHead } from "@/lib/seo";

/** 404 si no existe, no está publicado o ya venció. Un fallo de conexión no se disfraza de 404. */
export async function loadCityItem(type: CityItemType, ref: string): Promise<CityItem> {
  const item = await fetchCityItem(type, ref);
  if (!item) throw notFound();
  return item;
}

export function detailHead(item: CityItem | undefined) {
  if (!item) return {};
  const news = item.news;
  // Hay establecimientos con el mismo nombre en varios distritos, y entidades que además son un
  // teléfono de emergencia: el título los distingue en los resultados del buscador.
  const detail = item.facility
    ? item.district && `, ${item.district}`
    : item.service?.phone && !item.procedure && !item.education && ": teléfono";
  return pageHead({
    title: `${news?.seo.title ?? item.title}${detail || ""} | NexoCiudad`,
    description: news?.seo.description ?? item.summary,
    path: itemPath(item),
    type: "article",
    image:
      item.tourism?.image ??
      news?.image ??
      item.agenda?.image ??
      item.facility?.image ??
      item.institution?.image ??
      item.business?.image ??
      item.school?.image,
    published: news?.publishedAt,
    modified: news ? (news.editedAt ?? news.publishedAt) : undefined,
    crumbs: itemCrumbs(item),
    nodes: itemNodes(item),
  });
}
