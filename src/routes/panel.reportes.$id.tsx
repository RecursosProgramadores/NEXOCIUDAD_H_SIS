import { createFileRoute, redirect } from "@tanstack/react-router";

/** Dirección anterior de la ficha. */
export const Route = createFileRoute("/panel/reportes/$id")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/panel/comunidad/$id", params, replace: true });
  },
});
