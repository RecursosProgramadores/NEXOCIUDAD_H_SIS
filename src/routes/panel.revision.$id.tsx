import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { SourceReviewPage } from "@/components/panel/source-review-page";

export const Route = createFileRoute("/panel/revision/$id")({
  head: () => ({ meta: [{ title: "Revisar captura | Panel NexoCiudad" }] }),
  component: Captura,
});

function Captura() {
  const { id } = Route.useParams();
  return (
    <RequireModule module="source_review">
      <SourceReviewPage key={id} id={id} />
    </RequireModule>
  );
}
