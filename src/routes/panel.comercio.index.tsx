import { createFileRoute, stripSearchParams } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { BusinessTabs } from "@/components/panel/business-extras";
import { ContentListPage } from "@/components/panel/content-list-page";
import { contentFiltersSchema } from "@/lib/panel/filters";

export const Route = createFileRoute("/panel/comercio/")({
  validateSearch: contentFiltersSchema,
  search: { middlewares: [stripSearchParams({ estado: "todos", pagina: 1 })] },
  head: () => ({ meta: [{ title: "Comercio | Panel NexoCiudad" }] }),
  component: Comercio,
});

function Comercio() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="commerce">
      <ContentListPage
        type="businesses"
        intro={<BusinessTabs current="businesses" />}
        filters={filters}
        onChange={(search) => void navigate({ search })}
      />
    </RequireModule>
  );
}
