import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AgendaPage } from "@/components/nexociudad/agenda-page";
import { loadCityContent } from "@/lib/city-content";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/agenda")({
  validateSearch: z.object({
    cultura: z
      .string()
      .max(120)
      .regex(/^[a-z0-9-]+$/)
      .optional()
      .catch(undefined),
  }),
  loader: ({ context }) => loadCityContent(context.queryClient),
  head: () =>
    pageHead({
      title: "Agenda ciudadana | NexoCiudad Huánuco",
      description:
        "Agenda ciudadana de Huánuco: cuadrillas de negritos, actividades navideñas, cultura y comunidad, con fecha, lugar y recorrido.",
      path: "/agenda",
      crumbs: [{ name: "Agenda", path: "/agenda" }],
    }),
  component: EventsRoute,
});

function EventsRoute() {
  return <AgendaPage initial={Route.useLoaderData()} culture={Route.useSearch().cultura} />;
}
