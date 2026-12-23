import { createFileRoute } from "@tanstack/react-router";

import { fetchSitemap } from "@/lib/sitemap";

/** Se arma en cada visita: lo publicado entra y lo vencido sale sin desplegar de nuevo. */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        try {
          return new Response(await fetchSitemap(), {
            headers: {
              "content-type": "application/xml; charset=utf-8",
              "cache-control": "public, max-age=0, s-maxage=900",
            },
          });
        } catch (error) {
          // Mejor un fallo temporal que un mapa a medias: el buscador lo reintenta.
          console.error("sitemap", error instanceof Error ? error.message : "error");
          return new Response("Mapa del sitio no disponible por ahora.", {
            status: 503,
            headers: { "retry-after": "600" },
          });
        }
      },
    },
  },
});
