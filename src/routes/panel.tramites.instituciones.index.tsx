import { createFileRoute, stripSearchParams } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentListPage } from "@/components/panel/content-list-page";
import { ProcedureTabs } from "@/components/panel/procedure-tabs";
import { contentFiltersSchema } from "@/lib/panel/content";

export const Route = createFileRoute("/panel/tramites/instituciones/")({
  validateSearch: contentFiltersSchema,
  search: { middlewares: [stripSearchParams({ estado: "todos", pagina: 1 })] },
  head: () => ({ meta: [{ title: "Instituciones | Panel NexoCiudad" }] }),
  component: Instituciones,
});

function Instituciones() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="procedures">
      <ContentListPage
        type="institutions"
        intro={<ProcedureTabs current="institutions" />}
        filters={filters}
        onChange={(search) => void navigate({ search })}
      />
    </RequireModule>
  );
}
