import { createFileRoute } from "@tanstack/react-router";

import { CulturalFormPage } from "@/components/nexociudad/cultural-form-page";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/agenda_/registrar")({
  head: () =>
    pageHead({
      title: "Registrar una cuadrilla o actividad | NexoCiudad Huánuco",
      description:
        "Envía una cuadrilla o actividad cultural para que el equipo la revise y la publique.",
      path: "/agenda/registrar",
      crumbs: [{ name: "Registrar una actividad", path: "/agenda/registrar" }],
      noindex: true,
    }),
  component: () => <CulturalFormPage />,
});
