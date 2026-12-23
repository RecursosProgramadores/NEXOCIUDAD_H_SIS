import { createFileRoute, stripSearchParams } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { TourismListPage } from "@/components/panel/tourism-list-page";
import { tourismFiltersSchema } from "@/lib/panel/tourism";

export const Route = createFileRoute("/panel/turismo/")({
  validateSearch: tourismFiltersSchema,
  search: { middlewares: [stripSearchParams({ estado: "todos", pagina: 1 })] },
  head: () => ({ meta: [{ title: "Turismo | Panel NexoCiudad" }] }),
  component: Turismo,
});

function Turismo() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="tourism">
      <TourismListPage filters={filters} onChange={(search) => void navigate({ search })} />
    </RequireModule>
  );
}
