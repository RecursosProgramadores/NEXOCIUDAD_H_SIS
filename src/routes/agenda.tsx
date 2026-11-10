import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/nexociudad/app-shell";
import { EventsPage } from "@/components/nexociudad/pages";
import { CityProvider } from "@/components/nexociudad/shared";

export const Route = createFileRoute("/agenda")({
  head: () => ({ meta: [
    { title: "Agenda y cultura | NexoCiudad Huánuco" },
    { name: "description", content: "Descubre eventos, cultura y actividades comunitarias en Huánuco." },
    { property: "og:title", content: "Agenda y cultura | NexoCiudad" },
    { property: "og:description", content: "Actividades y momentos para compartir en Huánuco." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <CityProvider><AppShell><EventsPage /></AppShell></CityProvider>,
});