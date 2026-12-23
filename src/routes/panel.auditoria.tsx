import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { z } from "zod";

import { RequireModule } from "@/components/panel/access";
import { HistoryPage } from "@/components/panel/history-page";

const searchSchema = z.object({
  vista: z.enum(["decisiones", "registro"]).catch("decisiones").default("decisiones"),
  pagina: z.number().int().min(1).max(5000).catch(1).default(1),
});

export const Route = createFileRoute("/panel/auditoria")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams({ vista: "decisiones", pagina: 1 })] },
  head: ({ match }) => ({
    meta: [
      {
        title: `${match.search.vista === "registro" ? "Auditoría" : "Historial"} | Panel NexoCiudad`,
      },
    ],
  }),
  component: Auditoria,
});

function Auditoria() {
  const { vista, pagina } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module={vista === "registro" ? "audit" : "history"}>
      <HistoryPage
        tab={vista}
        page={pagina}
        onChange={(tab, page) => void navigate({ search: { vista: tab, pagina: page } })}
      />
    </RequireModule>
  );
}
