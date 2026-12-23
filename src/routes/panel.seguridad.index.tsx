import { createFileRoute, stripSearchParams } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { SecurityReportsPage } from "@/components/panel/reports-page";
import { reportFiltersSchema } from "@/lib/panel/reports";

export const Route = createFileRoute("/panel/seguridad/")({
  validateSearch: reportFiltersSchema,
  search: {
    middlewares: [stripSearchParams({ estado: "pending", orden: "prioridad", pagina: 1 })],
  },
  head: () => ({ meta: [{ title: "Seguridad | Panel NexoCiudad" }] }),
  component: Seguridad,
});

function Seguridad() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="security">
      <SecurityReportsPage filters={filters} onChange={(search) => void navigate({ search })} />
    </RequireModule>
  );
}
