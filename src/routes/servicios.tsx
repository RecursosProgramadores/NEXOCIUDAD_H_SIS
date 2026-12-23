import { createFileRoute } from "@tanstack/react-router";
import { ServicesPage } from "@/components/nexociudad/pages";
import { loadCityContent } from "@/lib/city-content";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/servicios")({
  loader: ({ context }) => loadCityContent(context.queryClient),
  head: () =>
    pageHead({
      title: "Servicios de la ciudad | NexoCiudad Huánuco",
      description: "Agua, electricidad, clima y trámites para Huánuco, Amarilis y Pillco Marca.",
      path: "/servicios",
      crumbs: [{ name: "Servicios", path: "/servicios" }],
    }),
  component: ServicesRoute,
});

function ServicesRoute() {
  return <ServicesPage initial={Route.useLoaderData()} />;
}
