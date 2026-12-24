import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/alertas/$id")({
  head: () => ({ meta: [{ title: "Alerta | Panel NexoCiudad" }] }),
  component: Alerta,
});

function Alerta() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="alerts">
      <ContentEditorPage
        key={id}
        type="alerts"
        id={id}
        onCreated={(created) => void navigate({ params: { id: created }, replace: true })}
      />
    </RequireModule>
  );
}
