import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { BusinessFormPage } from "@/components/nexociudad/business-form-page";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/comercio/registrar")({
  validateSearch: z.object({
    /** Categoría ya elegida. */
    categoria: z
      .string()
      .regex(/^[a-z-]{2,40}$/)
      .optional()
      .catch(undefined),
  }),
  head: () =>
    pageHead({
      title: "Registrar un negocio | NexoCiudad Huánuco",
      description: "Envía los datos de tu negocio para que el equipo los compruebe y los publique.",
      path: "/comercio/registrar",
      crumbs: [{ name: "Registrar un negocio", path: "/comercio/registrar" }],
      noindex: true,
    }),
  component: Registrar,
});

function Registrar() {
  const { categoria } = Route.useSearch();
  return <BusinessFormPage type={categoria} />;
}
