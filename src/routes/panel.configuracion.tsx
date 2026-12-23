import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { SettingsPage } from "@/components/panel/settings-page";

export const Route = createFileRoute("/panel/configuracion")({
  head: () => ({ meta: [{ title: "Configuración | Panel NexoCiudad" }] }),
  component: () => (
    <RequireModule module="settings">
      <SettingsPage />
    </RequireModule>
  ),
});
