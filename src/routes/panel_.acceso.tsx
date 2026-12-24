import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { z } from "zod";

import { LoginPage } from "@/components/panel/login-page";
import { safeReturnPath } from "@/lib/panel/session";
import panelCss from "@/styles/panel.css?url";

export const Route = createFileRoute("/panel_/acceso")({
  // La sesión vive en el navegador: el servidor nunca ve ni pinta datos del panel.
  ssr: false,
  validateSearch: z.object({ volver: z.string().optional().catch(undefined) }),
  head: () => ({
    meta: [
      { title: "Acceso al panel | NexoCiudad" },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [{ rel: "stylesheet", href: panelCss }],
  }),
  beforeLoad: async ({ context, search }) => {
    const session = await import("@/lib/panel/session");
    // Si no se puede comprobar la sesión, se muestra el formulario.
    const access = await context.queryClient.fetchQuery(session.accessQuery).catch(() => null);
    if (access) throw redirect({ href: session.safeReturnPath(search.volver), replace: true });
  },
  component: Acceso,
});

function Acceso() {
  const { volver } = Route.useSearch();
  const router = useRouter();
  const queryClient = useQueryClient();
  return (
    <LoginPage
      onSignedIn={() => {
        queryClient.removeQueries({ queryKey: ["panel"] });
        return router.navigate({ href: safeReturnPath(volver), replace: true });
      }}
    />
  );
}
