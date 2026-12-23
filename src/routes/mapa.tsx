import { createFileRoute } from "@tanstack/react-router";
import { MapPage } from "@/components/nexociudad/map-page";
import { loadCityContent } from "@/lib/city-content";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/mapa")({
  loader: ({ context }) => loadCityContent(context.queryClient),
  head: () =>
    pageHead({
      title: "Mapa ciudadano | NexoCiudad Huánuco",
      description:
        "Cierres de calle, avisos, lugares y actividades en Huánuco, Amarilis y Pillco Marca.",
      path: "/mapa",
      crumbs: [{ name: "Mapa", path: "/mapa" }],
    }),
  component: MapRoute,
});

function MapRoute() {
  return <MapPage initial={Route.useLoaderData()} />;
}
