import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/obras/$id")({
  head: () => ({ meta: [{ title: "Obra pública | Panel NexoCiudad" }] }),
  component: Obra,
});

function Obra() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="works">
      <ContentEditorPage
        key={id}
        type="works"
        id={id}
        onCreated={(created) => void navigate({ params: { id: created }, replace: true })}
      />
    </RequireModule>
  );
}
