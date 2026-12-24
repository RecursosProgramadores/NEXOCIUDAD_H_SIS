import { createFileRoute, stripSearchParams } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentListPage } from "@/components/panel/content-list-page";
import { EducationTabs } from "@/components/panel/education-tabs";
import { contentFiltersSchema } from "@/lib/panel/filters";

export const Route = createFileRoute("/panel/educacion/instituciones/")({
  validateSearch: contentFiltersSchema,
  search: { middlewares: [stripSearchParams({ estado: "todos", pagina: 1 })] },
  head: () => ({ meta: [{ title: "Instituciones educativas | Panel NexoCiudad" }] }),
  component: Instituciones,
});

function Instituciones() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="education">
      <ContentListPage
        type="schools"
        intro={<EducationTabs current="schools" />}
        filters={filters}
        onChange={(search) => void navigate({ search })}
      />
    </RequireModule>
  );
}
