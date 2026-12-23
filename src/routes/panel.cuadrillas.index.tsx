import { createFileRoute, stripSearchParams } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentListPage } from "@/components/panel/content-list-page";
import { EventsTabs } from "@/components/panel/events-tabs";
import { contentFiltersSchema } from "@/lib/panel/content";

export const Route = createFileRoute("/panel/cuadrillas/")({
  validateSearch: contentFiltersSchema,
  search: { middlewares: [stripSearchParams({ estado: "todos", pagina: 1 })] },
  head: () => ({ meta: [{ title: "Eventos culturales | Panel NexoCiudad" }] }),
  component: Cuadrillas,
});

function Cuadrillas() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="groups">
      <ContentListPage
        intro={<EventsTabs current={filters.ruta ? "negritos" : "groups"} />}
        type="groups"
        filters={filters}
        onChange={(search) => void navigate({ search })}
      />
    </RequireModule>
  );
}
