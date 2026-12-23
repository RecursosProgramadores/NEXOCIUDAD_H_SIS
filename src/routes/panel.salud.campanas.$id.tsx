import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/salud/campanas/$id")({
  head: () => ({ meta: [{ title: "Campaña de salud | Panel NexoCiudad" }] }),
  component: Campana,
});

function Campana() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="health">
      <ContentEditorPage
        key={id}
        type="campaigns"
        id={id}
        onCreated={(created) => void navigate({ params: { id: created }, replace: true })}
      />
    </RequireModule>
  );
}
