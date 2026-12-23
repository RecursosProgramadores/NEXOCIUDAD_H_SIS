import { createFileRoute } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { SourcesPage } from "@/components/panel/sources-page";

export const Route = createFileRoute("/panel/fuentes")({
  head: () => ({ meta: [{ title: "Fuentes | Panel NexoCiudad" }] }),
  component: () => (
    <RequireModule module="sources">
      <SourcesPage />
    </RequireModule>
  ),
});
