import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { z } from "zod";

import { RequireModule } from "@/components/panel/access";
import { ContentListPage } from "@/components/panel/content-list-page";
import { HealthTabs } from "@/components/panel/health-tabs";
import { contentFiltersSchema } from "@/lib/panel/filters";

export const Route = createFileRoute("/panel/salud/")({
  validateSearch: contentFiltersSchema
    .omit({ categoria: true, ruta: true })
    .extend({ vista: z.literal("contactos").optional().catch(undefined) }),
  search: { middlewares: [stripSearchParams({ estado: "todos", pagina: 1 })] },
  head: () => ({ meta: [{ title: "Salud | Panel NexoCiudad" }] }),
  component: Salud,
});

function Salud() {
  const { vista, ...filters } = Route.useSearch();
  const navigate = Route.useNavigate();
  const contacts = vista === "contactos";
  return (
    <RequireModule module="health">
      <ContentListPage
        type={contacts ? "services" : "publications"}
        intro={<HealthTabs current={contacts ? "contacts" : "advice"} />}
        filters={{ ...filters, categoria: "salud" }}
        onChange={({ estado, q, pagina }) =>
          void navigate({ search: { estado, q, pagina, vista } })
        }
      />
    </RequireModule>
  );
}
