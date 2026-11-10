import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/nexociudad/app-shell";
import { PrivacyPage } from "@/components/nexociudad/pages";
import { CityProvider } from "@/components/nexociudad/shared";

export const Route = createFileRoute("/privacidad")({
  head: () => ({ meta: [
    { title: "Privacidad y datos | NexoCiudad Huánuco" },
    { name: "description", content: "Conoce cómo funciona la versión de demostración de NexoCiudad." },
    { property: "og:title", content: "Privacidad y datos | NexoCiudad" },
    { property: "og:description", content: "Información clara sobre esta experiencia de demostración." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <CityProvider><AppShell><PrivacyPage /></AppShell></CityProvider>,
});