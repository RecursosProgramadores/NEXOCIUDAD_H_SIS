import { createFileRoute, stripSearchParams } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { JobsListPage } from "@/components/panel/jobs-list-page";
import { jobFiltersSchema } from "@/lib/panel/filters";

export const Route = createFileRoute("/panel/empleos/")({
  validateSearch: jobFiltersSchema,
  search: { middlewares: [stripSearchParams({ estado: "todos", pagina: 1 })] },
  head: () => ({ meta: [{ title: "Empleos | Panel NexoCiudad" }] }),
  component: Empleos,
});

function Empleos() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="jobs">
      <JobsListPage filters={filters} onChange={(search) => void navigate({ search })} />
    </RequireModule>
  );
}
