import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/transito/terminales/$id")({
  head: () => ({ meta: [{ title: "Terminal | Panel NexoCiudad" }] }),
  component: Terminal,
});

function Terminal() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="traffic">
      <ContentEditorPage
        key={id}
        type="terminals"
        id={id}
        onCreated={(created) => void navigate({ params: { id: created }, replace: true })}
      />
    </RequireModule>
  );
}
