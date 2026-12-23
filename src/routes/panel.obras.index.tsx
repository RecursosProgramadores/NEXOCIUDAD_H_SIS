import { createFileRoute, stripSearchParams } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentListPage } from "@/components/panel/content-list-page";
import { contentFiltersSchema } from "@/lib/panel/filters";

export const Route = createFileRoute("/panel/obras/")({
  validateSearch: contentFiltersSchema,
  search: { middlewares: [stripSearchParams({ estado: "todos", pagina: 1 })] },
  head: () => ({ meta: [{ title: "Obras públicas | Panel NexoCiudad" }] }),
  component: Obras,
});

function Obras() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="works">
      <ContentListPage
        type="works"
        filters={filters}
        onChange={(search) => void navigate({ search })}
      />
    </RequireModule>
  );
}
