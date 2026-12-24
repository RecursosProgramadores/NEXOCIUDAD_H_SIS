import { createFileRoute, stripSearchParams } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentListPage } from "@/components/panel/content-list-page";
import { TrafficTabs } from "@/components/panel/traffic-tabs";
import { contentFiltersSchema } from "@/lib/panel/filters";

export const Route = createFileRoute("/panel/transito/transporte/")({
  validateSearch: contentFiltersSchema,
  search: { middlewares: [stripSearchParams({ estado: "todos", pagina: 1 })] },
  head: () => ({ meta: [{ title: "Transporte público | Panel NexoCiudad" }] }),
  component: Transporte,
});

function Transporte() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="traffic">
      <ContentListPage
        type="transport"
        intro={<TrafficTabs current="transport" />}
        filters={filters}
        onChange={(search) => void navigate({ search })}
      />
    </RequireModule>
  );
}
