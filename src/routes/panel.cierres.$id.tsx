import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ClosureDetailPage } from "@/components/panel/closure-detail-page";

export const Route = createFileRoute("/panel/cierres/$id")({
  head: () => ({ meta: [{ title: "Cierre | Panel NexoCiudad" }] }),
  component: Cierre,
});

function Cierre() {
  const { id } = Route.useParams();
  return (
    <RequireModule module="closures">
      <ClosureDetailPage id={id} />
    </RequireModule>
  );
}
