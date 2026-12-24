import { createFileRoute, redirect } from "@tanstack/react-router";

import { reportFiltersSchema } from "@/lib/panel/filters";

/** Dirección anterior de la bandeja. */
export const Route = createFileRoute("/panel/reportes/")({
  validateSearch: reportFiltersSchema,
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/panel/comunidad", search, replace: true });
  },
});
