import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/turismo/$id")({
  head: () => ({ meta: [{ title: "Ficha turística | Panel NexoCiudad" }] }),
  component: Lugar,
});

function Lugar() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="tourism">
      <ContentEditorPage
        key={id}
        type="tourism"
        id={id}
        onCreated={(created) => void navigate({ params: { id: created }, replace: true })}
      />
    </RequireModule>
  );
}
