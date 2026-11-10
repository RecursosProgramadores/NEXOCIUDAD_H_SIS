import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/nexociudad/app-shell";
import { MapPage } from "@/components/nexociudad/pages";
import { CityProvider } from "@/components/nexociudad/shared";

export const Route = createFileRoute("/mapa")({
  head: () => ({ meta: [
    { title: "Mapa ciudadano | NexoCiudad Huánuco" },
    { name: "description", content: "Explora una vista ilustrativa de información ciudadana por tema y distrito." },
    { property: "og:title", content: "Mapa ciudadano | NexoCiudad" },
    { property: "og:description", content: "Una vista ilustrativa para explorar temas de la ciudad." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <CityProvider><AppShell><MapPage /></AppShell></CityProvider>,
});