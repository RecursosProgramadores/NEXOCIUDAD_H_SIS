import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";

export const Route = createFileRoute("/panel/comercio/promociones/$id")({
  /** Negocio ya elegido en una promoción nueva. */
  validateSearch: z.object({ negocio: z.string().uuid().optional().catch(undefined) }),
  head: () => ({ meta: [{ title: "Promoción | Panel NexoCiudad" }] }),
  component: Promocion,
});

function Promocion() {
  const { id } = Route.useParams();
  const { negocio } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="commerce">
      <ContentEditorPage
        key={id}
        type="promotions"
        id={id}
        {...(negocio ? { defaults: { place_id: negocio } } : {})}
        onCreated={(created) =>
          void navigate({ params: { id: created }, search: {}, replace: true })
        }
      />
    </RequireModule>
  );
}
