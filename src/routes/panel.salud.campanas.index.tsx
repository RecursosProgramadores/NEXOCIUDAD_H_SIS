import { createFileRoute, stripSearchParams } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentListPage } from "@/components/panel/content-list-page";
import { HealthTabs } from "@/components/panel/health-tabs";
import { contentFiltersSchema } from "@/lib/panel/filters";

export const Route = createFileRoute("/panel/salud/campanas/")({
  validateSearch: contentFiltersSchema,
  search: { middlewares: [stripSearchParams({ estado: "todos", pagina: 1 })] },
  head: () => ({ meta: [{ title: "Campañas de salud | Panel NexoCiudad" }] }),
  component: Campanas,
});

function Campanas() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="health">
      <ContentListPage
        type="campaigns"
        intro={<HealthTabs current="campaigns" />}
        filters={filters}
        onChange={(search) => void navigate({ search })}
      />
    </RequireModule>
  );
}
