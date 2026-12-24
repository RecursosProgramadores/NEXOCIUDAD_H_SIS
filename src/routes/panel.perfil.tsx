import { createFileRoute } from "@tanstack/react-router";

import { ProfilePage } from "@/components/panel/profile-page";
import { usePanelSignOut } from "@/hooks/use-panel-sign-out";

export const Route = createFileRoute("/panel/perfil")({
  head: () => ({ meta: [{ title: "Mi perfil | Panel NexoCiudad" }] }),
  component: Perfil,
});

function Perfil() {
  const leave = usePanelSignOut();
  return <ProfilePage onSignOut={() => void leave()} />;
}
