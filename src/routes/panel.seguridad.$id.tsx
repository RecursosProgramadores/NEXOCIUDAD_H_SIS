import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ReportDetailPage } from "@/components/panel/report-detail-page";

export const Route = createFileRoute("/panel/seguridad/$id")({
  head: () => ({ meta: [{ title: "Reporte de seguridad | Panel NexoCiudad" }] }),
  component: Reporte,
});

function Reporte() {
  const { id } = Route.useParams();
  return (
    <RequireModule module="security">
      <ReportDetailPage id={id} area="seguridad" />
    </RequireModule>
  );
}
