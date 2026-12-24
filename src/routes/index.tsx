import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/nexociudad/home-page";
import { loadCityContent } from "@/lib/city-content";
import { organizationNode, pageHead, websiteNode } from "@/lib/seo";

export const Route = createFileRoute("/")({
  loader: ({ context }) => loadCityContent(context.queryClient),
  head: () =>
    pageHead({
      title: "NexoCiudad | Una Huánuco más informada, más conectada",
      description:
        "Noticias, alertas, servicios, agenda y trámites de Huánuco, Amarilis y Pillco Marca, con su fuente y su fecha.",
      path: "/",
      nodes: [websiteNode, organizationNode],
    }),
  component: HomeRoute,
});

function HomeRoute() {
  return <HomePage initial={Route.useLoaderData()} />;
}
