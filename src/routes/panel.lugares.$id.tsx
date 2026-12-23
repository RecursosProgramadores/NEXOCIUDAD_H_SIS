import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/lugares/$id")({
  head: () => ({ meta: [{ title: "Lugar | Panel NexoCiudad" }] }),
  component: Lugar,
});

function Lugar() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="places">
      <ContentEditorPage
        key={id}
        type="places"
        id={id}
        onCreated={(created) => void navigate({ params: { id: created }, replace: true })}
      />
    </RequireModule>
  );
}
