// Mapa del sitio. Solo pide direcciones y fechas de lo que ya es público.
import { z } from "zod";

import { getApiConfig, localCatalogs, request, requireConfig } from "@/lib/nexociudad-api";
import { absolute } from "@/lib/seo";

/** Páginas propias. Sin buscador, formularios de registro, seguimiento ni panel. */
export const staticPaths = [
  "/",
  ...localCatalogs().categories.map(({ slug }) => `/categoria/${slug}`),
  "/agenda",
  "/servicios",
  "/mapa",
  "/explorar",
  "/ruta-negritos",
  "/reportar",
  "/contacto",
  "/privacidad",
];

const published = "status=eq.published";
const sources = [
  { table: "publications", prefix: "/publicacion/", filter: published },
  { table: "events", prefix: "/evento/", filter: published },
  { table: "services", prefix: "/servicio/", filter: published },
  { table: "places", prefix: "/lugar/", filter: published },
  { table: "cultural_groups", prefix: "/cultura/", filter: published },
  { table: "job_opportunities", prefix: "/empleo/", filter: published },
  {
    table: "citizen_reports",
    prefix: "/comunidad/",
    slug: "slug:public_slug",
    updated: "updated_at:public_updated_at",
    filter: "status=in.(published,in_progress,resolved)&published_at=not.is.null",
  },
];
const rows = z.array(z.object({ slug: z.string(), updated_at: z.string().nullable() }));
const PAGE = 1000;

const escapeXml = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export type SitemapEntry = { path: string; modified?: string | null };

export const sitemapXml = (entries: SitemapEntry[]) =>
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    ({ path, modified }) =>
      `<url><loc>${escapeXml(absolute(path))}</loc>${
        modified ? `<lastmod>${new Date(modified).toISOString()}</lastmod>` : ""
      }</url>`,
  )
  .join("\n")}
</urlset>
`;

export async function fetchSitemap(config = getApiConfig()): Promise<string> {
  const api = requireConfig(config);
  const dynamic = await Promise.all(
    sources.map(async ({ table, prefix, filter, slug = "slug", updated = "updated_at" }) => {
      const found: SitemapEntry[] = [];
      for (let offset = 0; ; offset += PAGE) {
        const page = await request(
          api,
          `${table}?select=${slug},${updated}&${filter}&order=${slug.split(":").at(-1)}&limit=${PAGE}&offset=${offset}`,
          rows,
        );
        found.push(...page.map((row) => ({ path: prefix + row.slug, modified: row.updated_at })));
        if (page.length < PAGE) return found;
      }
    }),
  );
  return sitemapXml([...staticPaths.map((path) => ({ path })), ...dynamic.flat()]);
}
