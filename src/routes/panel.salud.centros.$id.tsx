import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/salud/centros/$id")({
  head: () => ({ meta: [{ title: "Establecimiento de salud | Panel NexoCiudad" }] }),
  component: Centro,
});

function Centro() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="health">
      <ContentEditorPage
        key={id}
        type="facilities"
        id={id}
        onCreated={(created) => void navigate({ params: { id: created }, replace: true })}
      />
    </RequireModule>
  );
}
