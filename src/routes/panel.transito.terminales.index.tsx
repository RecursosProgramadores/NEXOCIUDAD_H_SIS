import { createFileRoute, stripSearchParams } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentListPage } from "@/components/panel/content-list-page";
import { TrafficTabs } from "@/components/panel/traffic-tabs";
import { contentFiltersSchema } from "@/lib/panel/content";

export const Route = createFileRoute("/panel/transito/terminales/")({
  validateSearch: contentFiltersSchema,
  search: { middlewares: [stripSearchParams({ estado: "todos", pagina: 1 })] },
  head: () => ({ meta: [{ title: "Terminales | Panel NexoCiudad" }] }),
  component: Terminales,
});

function Terminales() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="traffic">
      <ContentListPage
        type="terminals"
        intro={<TrafficTabs current="terminals" />}
        filters={filters}
        onChange={(search) => void navigate({ search })}
      />
    </RequireModule>
  );
}
