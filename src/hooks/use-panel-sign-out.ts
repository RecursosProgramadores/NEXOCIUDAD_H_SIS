import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";

import { signOut } from "@/lib/panel/session";

/** Cierra la sesión, olvida los datos cargados y vuelve al acceso. */
export function usePanelSignOut() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return async () => {
    await signOut();
    queryClient.removeQueries({ queryKey: ["panel"] });
    await router.navigate({ to: "/panel/acceso", replace: true });
  };
}
