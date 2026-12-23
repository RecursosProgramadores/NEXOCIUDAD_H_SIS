import { createFileRoute, stripSearchParams } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { SourceReviewList } from "@/components/panel/source-review-list";
import { reviewFiltersSchema } from "@/lib/panel/source-review";

export const Route = createFileRoute("/panel/revision/")({
  validateSearch: reviewFiltersSchema,
  search: { middlewares: [stripSearchParams({ estado: "pending", pagina: 1 })] },
  head: () => ({ meta: [{ title: "Fuentes por revisar | Panel NexoCiudad" }] }),
  component: Revision,
});

function Revision() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="source_review">
      <SourceReviewList filters={filters} onChange={(search) => void navigate({ search })} />
    </RequireModule>
  );
}
