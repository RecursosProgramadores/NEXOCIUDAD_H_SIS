import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/electricidad/$id")({
  head: () => ({ meta: [{ title: "Aviso eléctrico | Panel NexoCiudad" }] }),
  component: Aviso,
});

function Aviso() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="power">
      <ContentEditorPage
        key={id}
        type="power"
        id={id}
        onCreated={(created) => void navigate({ params: { id: created }, replace: true })}
      />
    </RequireModule>
  );
}
