import { useEffect } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { createFileRoute, Outlet, redirect, useRouter } from "@tanstack/react-router";

import { AccessProvider } from "@/components/panel/access";
import { PanelShell } from "@/components/panel/panel-shell";
import { ErrorNotice, Loading, Notice } from "@/components/panel/panel-states";
import { usePanelSignOut } from "@/hooks/use-panel-sign-out";
import { PanelError } from "@/lib/panel/errors";
import { accessQuery } from "@/lib/panel/session";
import { getSupabase } from "@/lib/supabase";
import panelCss from "@/styles/panel.css?url";

function setPanelDefaults(queryClient: QueryClient) {
  queryClient.setQueryDefaults(["panel"], {
    // Un permiso denegado no se arregla repitiendo la petición.
    retry: (failures, error) =>
      failures < 2 && !(error instanceof PanelError && ["auth", "permission"].includes(error.kind)),
  });
}

export const Route = createFileRoute("/panel")({
  // La sesión vive en el navegador: el servidor nunca ve ni pinta datos del panel.
  ssr: false,
  head: () => ({
    meta: [
      { title: "Panel del equipo | NexoCiudad" },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [{ rel: "stylesheet", href: panelCss }],
  }),
  beforeLoad: async ({ context, location }) => {
    setPanelDefaults(context.queryClient);
    const access = await context.queryClient.fetchQuery(accessQuery);
    if (!access) {
      throw redirect({ to: "/panel/acceso", search: { volver: location.href }, replace: true });
    }
  },
  pendingComponent: () => (
    <main className="nc-page nc-panel-page">
      <Loading />
    </main>
  ),
  errorComponent: PanelLoadError,
  component: PanelLayout,
});

function PanelLoadError({ error, reset }: { error: unknown; reset: () => void }) {
  const router = useRouter();
  return (
    <main className="nc-app-shell nc-panel nc-page nc-panel-page">
      <ErrorNotice
        error={error}
        onRetry={() => {
          reset();
          void router.invalidate();
        }}
      />
    </main>
  );
}

function PanelLayout() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { data: access, error } = useQuery(accessQuery);
  const userId = access?.userId;
  const leave = usePanelSignOut();

  // Un «sesión vencida» o «sin permiso» en cualquier consulta obliga a releer los roles.
  useEffect(() => {
    const recheck = (failure: unknown) => {
      if (failure instanceof PanelError && ["auth", "permission"].includes(failure.kind)) {
        void queryClient.invalidateQueries({ queryKey: accessQuery.queryKey });
      }
    };
    const stopQueries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "error") recheck(event.action.error);
    });
    const stopMutations = queryClient.getMutationCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "error") recheck(event.action.error);
    });
    return () => {
      stopQueries();
      stopMutations();
    };
  }, [queryClient]);

  // Cierre de sesión o cambio de cuenta, también desde otra pestaña: se olvidan los datos cargados.
  useEffect(() => {
    const { data } = getSupabase().auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION" || (session?.user.id ?? null) === (userId ?? null)) return;
      // Fuera del aviso: Supabase bloquea la sesión mientras lo atiende.
      setTimeout(() => {
        queryClient.removeQueries({ queryKey: ["panel"] });
        void router.invalidate();
      });
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient, router, userId]);

  // La sesión venció con el panel abierto.
  const signedOut = access === null;
  useEffect(() => {
    if (signedOut) void router.invalidate();
  }, [router, signedOut]);

  if (!access) return null;

  return (
    <AccessProvider value={access}>
      <PanelShell
        access={access}
        offline={error instanceof PanelError && error.kind === "network"}
        onSignOut={leave}
      >
        {access.roles.length > 0 ? (
          <Outlet />
        ) : (
          <div className="nc-page nc-panel-page">
            <Notice
              tone="denied"
              heading="h1"
              title={
                access.suspended ? "Tu cuenta está suspendida" : "Tu cuenta aún no tiene un rol"
              }
              description="Un administrador puede cambiarlo. Esta pantalla se actualiza sola cuando lo haga."
            />
          </div>
        )}
      </PanelShell>
    </AccessProvider>
  );
}
