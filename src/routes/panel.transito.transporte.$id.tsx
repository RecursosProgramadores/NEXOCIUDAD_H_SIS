import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/transito/transporte/$id")({
  head: () => ({ meta: [{ title: "Ruta | Panel NexoCiudad" }] }),
  component: Ruta,
});

function Ruta() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="traffic">
      <ContentEditorPage
        key={id}
        type="transport"
        id={id}
        onCreated={(created) => void navigate({ params: { id: created }, replace: true })}
      />
    </RequireModule>
  );
}
