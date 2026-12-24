import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/servicios/$id")({
  head: () => ({ meta: [{ title: "Servicio | Panel NexoCiudad" }] }),
  component: Servicio,
});

function Servicio() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="services">
      <ContentEditorPage
        key={id}
        type="services"
        id={id}
        onCreated={(created) => void navigate({ params: { id: created }, replace: true })}
      />
    </RequireModule>
  );
}
