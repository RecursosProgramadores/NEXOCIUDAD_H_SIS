import { createFileRoute } from "@tanstack/react-router";
import { SearchPage } from "@/components/nexociudad/pages";
import { loadCityContent } from "@/lib/city-content";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/buscar")({
  validateSearch: (search: Record<string, unknown>) => ({
    q: typeof search["q"] === "string" ? search["q"] : "",
  }),
  loader: ({ context }) => loadCityContent(context.queryClient),
  head: () =>
    pageHead({
      title: "Buscar información | NexoCiudad Huánuco",
      description: "Busca noticias, servicios, eventos y orientación para la ciudad de Huánuco.",
      path: "/buscar",
      crumbs: [{ name: "Buscar", path: "/buscar" }],
      noindex: true,
    }),
  component: SearchRoute,
});

function SearchRoute() {
  const { q } = Route.useSearch();
  return <SearchPage key={q} initial={Route.useLoaderData()} query={q} />;
}
