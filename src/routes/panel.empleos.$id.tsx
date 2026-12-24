import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { RequireModule } from "@/components/panel/access";
import { JobEditorPage } from "@/components/panel/job-editor-page";

export const Route = createFileRoute("/panel/empleos/$id")({
  validateSearch: z.object({ desde: z.string().uuid().optional().catch(undefined) }),
  head: () => ({ meta: [{ title: "Oportunidad | Panel NexoCiudad" }] }),
  component: Empleo,
});

function Empleo() {
  const { id } = Route.useParams();
  const { desde } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="jobs">
      <JobEditorPage
        key={`${id}-${desde ?? ""}`}
        id={id}
        copyFrom={desde}
        onCreated={(created) =>
          void navigate({ params: { id: created }, search: {}, replace: true })
        }
      />
    </RequireModule>
  );
}
