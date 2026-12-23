import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { RequireModule } from "@/components/panel/access";
import { ContentEditorPage } from "@/components/panel/content-editor-page";
import { QueryState } from "@/components/panel/panel-states";
import { requestDefaults } from "@/lib/panel/commerce";
import { catalogsQuery, reportQuery } from "@/lib/panel/reports";

export const Route = createFileRoute("/panel/comercio/$id")({
  /** Solicitud de la web con la que se rellena una ficha nueva. */
  validateSearch: z.object({ solicitud: z.string().uuid().optional().catch(undefined) }),
  head: () => ({ meta: [{ title: "Negocio | Panel NexoCiudad" }] }),
  component: Negocio,
});

function Negocio() {
  const { id } = Route.useParams();
  const { solicitud } = Route.useSearch();
  return (
    <RequireModule module="commerce">
      {id === "nuevo" && solicitud ? <FromRequest id={solicitud} /> : <Editor id={id} />}
    </RequireModule>
  );
}

function FromRequest({ id }: { id: string }) {
  const report = useQuery(reportQuery(id));
  const catalogs = useQuery(catalogsQuery);
  return (
    <QueryState query={report}>
      {(row) => (
        <QueryState query={catalogs}>
          {({ districts }) => <Editor id="nuevo" defaults={requestDefaults(row, districts)} />}
        </QueryState>
      )}
    </QueryState>
  );
}

function Editor({ id, defaults }: { id: string; defaults?: Record<string, unknown> }) {
  const navigate = Route.useNavigate();
  return (
    <ContentEditorPage
      key={id}
      type="businesses"
      id={id}
      {...(defaults ? { defaults } : {})}
      onCreated={(created) =>
        void navigate({ params: { id: created }, search: (search) => search, replace: true })
      }
    />
  );
}
