import { createFileRoute, stripSearchParams } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { MessagesPage } from "@/components/panel/messages-page";
import { messageFiltersSchema } from "@/lib/panel/messages";

export const Route = createFileRoute("/panel/mensajes")({
  validateSearch: messageFiltersSchema,
  search: { middlewares: [stripSearchParams({ estado: "new", pagina: 1 })] },
  head: () => ({ meta: [{ title: "Mensajes | Panel NexoCiudad" }] }),
  component: Mensajes,
});

function Mensajes() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="messages">
      <MessagesPage filters={filters} onChange={(search) => void navigate({ search })} />
    </RequireModule>
  );
}
