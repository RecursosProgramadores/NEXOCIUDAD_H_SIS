import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/nexociudad/app-shell";
import { ReportPage } from "@/components/nexociudad/pages";
import { CityProvider } from "@/components/nexociudad/shared";

export const Route = createFileRoute("/reportar")({
  head: () => ({ meta: [
    { title: "Reportar una incidencia | NexoCiudad Huánuco" },
    { name: "description", content: "Comparte una situación de tu zona mediante un formulario de demostración." },
    { property: "og:title", content: "Reportar una incidencia | NexoCiudad" },
    { property: "og:description", content: "Tu ciudad también se construye con tu voz." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <CityProvider><AppShell><ReportPage /></AppShell></CityProvider>,
});