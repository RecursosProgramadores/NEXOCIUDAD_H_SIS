import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/nexociudad/app-shell";
import { ExplorePage } from "@/components/nexociudad/pages";
import { CityProvider } from "@/components/nexociudad/shared";

export const Route = createFileRoute("/explorar")({
  head: () => ({ meta: [
    { title: "Explorar categorías | NexoCiudad Huánuco" },
    { name: "description", content: "Explora las 16 categorías de información, servicios y comunidad en Huánuco." },
    { property: "og:title", content: "Explorar categorías | NexoCiudad" },
    { property: "og:description", content: "Encuentra información, servicios y actividades para Huánuco." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <CityProvider><AppShell><ExplorePage /></AppShell></CityProvider>,
});