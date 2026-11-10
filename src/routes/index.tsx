import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/nexociudad/app-shell";
import { HomePage } from "@/components/nexociudad/pages";
import { CityProvider } from "@/components/nexociudad/shared";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "NexoCiudad — Huánuco, conectada contigo" },
      { name: "description", content: "Información, servicios y comunidad para Huánuco, Amarilis y Pillco Marca." },
      { property: "og:title", content: "NexoCiudad — Huánuco, conectada contigo" },
      { property: "og:description", content: "Información, servicios y comunidad para Huánuco, Amarilis y Pillco Marca." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomeRoute,
});

function HomeRoute() {
  return <CityProvider><AppShell><HomePage /></AppShell></CityProvider>;
}
