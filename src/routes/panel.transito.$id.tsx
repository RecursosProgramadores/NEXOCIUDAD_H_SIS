import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/transito/$id")({
  head: () => ({ meta: [{ title: "Incidencia | Panel NexoCiudad" }] }),
  component: Incidencia,
});

function Incidencia() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="traffic">
      <ContentEditorPage
        key={id}
        type="incidents"
        id={id}
        onCreated={(created) => void navigate({ params: { id: created }, replace: true })}
      />
    </RequireModule>
  );
}
