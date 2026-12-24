import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { UsersPage } from "@/components/panel/users-page";

export const Route = createFileRoute("/panel/usuarios")({
  head: () => ({ meta: [{ title: "Usuarios y roles | Panel NexoCiudad" }] }),
  component: () => (
    <RequireModule module="users">
      <UsersPage />
    </RequireModule>
  ),
});
