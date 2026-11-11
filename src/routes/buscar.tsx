import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/nexociudad/app-shell";
import { SearchPage } from "@/components/nexociudad/pages";
import { CityProvider } from "@/components/nexociudad/shared";

export const Route = createFileRoute("/buscar")({
  validateSearch: (search: Record<string, unknown>) => ({ q: typeof search["q"] === "string" ? search["q"] : "" }),
  head: () => ({ meta: [
    { title: "Buscar información | NexoCiudad Huánuco" },
    { name: "description", content: "Busca noticias, servicios, eventos y orientación para la ciudad de Huánuco." },
    { property: "og:title", content: "Buscar información | NexoCiudad" },
    { property: "og:description", content: "Encuentra publicaciones y temas de Huánuco." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: SearchRoute,
});

function SearchRoute() {
  const { q } = Route.useSearch();
  return <CityProvider><AppShell><SearchPage query={q} /></AppShell></CityProvider>;
}