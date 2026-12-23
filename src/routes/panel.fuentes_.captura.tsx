import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { RequireModule } from "@/components/panel/access";
import { ManualCapturePage } from "@/components/panel/manual-capture-page";

export const Route = createFileRoute("/panel/fuentes_/captura")({
  validateSearch: z.object({ fuente: z.string().uuid().optional().catch(undefined) }),
  head: () => ({ meta: [{ title: "Registrar captura | Panel NexoCiudad" }] }),
  component: Captura,
});

function Captura() {
  const { fuente } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="sources">
      <ManualCapturePage
        sourceId={fuente}
        onSaved={(id) => void navigate({ to: "/panel/revision/$id", params: { id } })}
      />
    </RequireModule>
  );
}
