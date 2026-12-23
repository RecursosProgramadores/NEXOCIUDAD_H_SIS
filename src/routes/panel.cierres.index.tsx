import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { z } from "zod";

import { RequireModule } from "@/components/panel/access";
import { ClosuresPage } from "@/components/panel/closures-page";

const searchSchema = z.object({
  vista: z
    .enum(["recibidos", "en-revision", "activos", "por-caducar", "archivo"])
    .catch("activos")
    .default("activos"),
  pagina: z.number().int().min(1).max(5000).catch(1).default(1),
});

export const Route = createFileRoute("/panel/cierres/")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams({ vista: "activos", pagina: 1 })] },
  head: () => ({ meta: [{ title: "Cierres de calles | Panel NexoCiudad" }] }),
  component: Cierres,
});

function Cierres() {
  const { vista, pagina } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="closures">
      <ClosuresPage
        tab={vista}
        page={pagina}
        onChange={(tab, page) => void navigate({ search: { vista: tab, pagina: page } })}
      />
    </RequireModule>
  );
}
