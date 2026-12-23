import { createFileRoute } from "@tanstack/react-router";

import { z } from "zod";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/cuadrillas/$id")({
  validateSearch: z.object({ ruta: z.literal("negritos").optional().catch(undefined) }),
  head: () => ({ meta: [{ title: "Evento cultural | Panel NexoCiudad" }] }),
  component: Cuadrilla,
});

function Cuadrilla() {
  const { id } = Route.useParams();
  const { ruta } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="groups">
      <ContentEditorPage
        key={id}
        type="groups"
        id={id}
        {...(ruta ? { defaults: { is_negritos: true, group_type: "cuadrilla" } } : {})}
        onCreated={(created) => void navigate({ params: { id: created }, replace: true })}
      />
    </RequireModule>
  );
}
