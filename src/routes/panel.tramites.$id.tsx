import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/tramites/$id")({
  head: () => ({ meta: [{ title: "Trámite | Panel NexoCiudad" }] }),
  component: Tramite,
});

function Tramite() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="procedures">
      <ContentEditorPage
        key={id}
        type="procedures"
        id={id}
        onCreated={(created) => void navigate({ params: { id: created }, replace: true })}
      />
    </RequireModule>
  );
}
