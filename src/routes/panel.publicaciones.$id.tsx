import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/publicaciones/$id")({
  head: () => ({ meta: [{ title: "Publicación | Panel NexoCiudad" }] }),
  component: Publicacion,
});

function Publicacion() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="publications">
      <ContentEditorPage
        key={id}
        type="publications"
        id={id}
        onCreated={(created) => void navigate({ params: { id: created }, replace: true })}
      />
    </RequireModule>
  );
}
