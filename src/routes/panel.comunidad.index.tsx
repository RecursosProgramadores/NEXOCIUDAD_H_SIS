import { createFileRoute, stripSearchParams } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ReportsPage } from "@/components/panel/reports-page";
import { reportFiltersSchema } from "@/lib/panel/reports";

export const Route = createFileRoute("/panel/comunidad/")({
  validateSearch: reportFiltersSchema,
  search: {
    middlewares: [stripSearchParams({ estado: "pending", orden: "prioridad", pagina: 1 })],
  },
  head: () => ({ meta: [{ title: "Comunidad | Panel NexoCiudad" }] }),
  component: Comunidad,
});

function Comunidad() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="community">
      <ReportsPage filters={filters} onChange={(search) => void navigate({ search })} />
    </RequireModule>
  );
}
