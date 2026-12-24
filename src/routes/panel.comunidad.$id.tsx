import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ReportDetailPage } from "@/components/panel/report-detail-page";

export const Route = createFileRoute("/panel/comunidad/$id")({
  head: () => ({ meta: [{ title: "Participación | Panel NexoCiudad" }] }),
  component: Participacion,
});

function Participacion() {
  const { id } = Route.useParams();
  return (
    <RequireModule module="reports">
      <ReportDetailPage id={id} />
    </RequireModule>
  );
}
