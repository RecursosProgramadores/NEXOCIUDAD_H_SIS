import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/educacion/$id")({
  head: () => ({ meta: [{ title: "Oportunidad | Panel NexoCiudad" }] }),
  component: Oportunidad,
});

function Oportunidad() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="education">
      <ContentEditorPage
        key={id}
        type="opportunities"
        id={id}
        onCreated={(created) => void navigate({ params: { id: created }, replace: true })}
      />
    </RequireModule>
  );
}
