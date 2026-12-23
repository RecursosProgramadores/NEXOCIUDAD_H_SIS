import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/educacion/instituciones/$id")({
  head: () => ({ meta: [{ title: "Institución educativa | Panel NexoCiudad" }] }),
  component: Institucion,
});

function Institucion() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="education">
      <ContentEditorPage
        key={id}
        type="schools"
        id={id}
        onCreated={(created) => void navigate({ params: { id: created }, replace: true })}
      />
    </RequireModule>
  );
}
