import { createFileRoute } from "@tanstack/react-router";

import { z } from "zod";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/eventos/$id")({
  // Desde una ficha cultural se abre una fecha nueva ya enlazada.
  validateSearch: z.object({ ficha: z.string().uuid().optional().catch(undefined) }),
  head: () => ({ meta: [{ title: "Evento | Panel NexoCiudad" }] }),
  component: Evento,
});

function Evento() {
  const { id } = Route.useParams();
  const { ficha } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="events">
      <ContentEditorPage
        key={id}
        type="events"
        id={id}
        {...(ficha ? { defaults: { group_id: ficha, event_type: "cuadrilla" } } : {})}
        onCreated={(created) => void navigate({ params: { id: created }, replace: true })}
      />
    </RequireModule>
  );
}
