import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useLayoutEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AppShell } from "@/components/nexociudad/app-shell";
import { Measurement } from "@/components/nexociudad/consent";
import { CityProvider } from "@/components/nexociudad/shared";
import { loadCatalogs } from "@/lib/city-catalogs";
import { applyPreferences, bootScript } from "@/lib/preferences";
import { SITE_NAME } from "@/lib/seo";
import { NotFoundPage } from "@/components/nexociudad/status-pages";

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          No pudimos cargar esta página
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Ocurrió un problema de nuestro lado. Vuelve a intentarlo o regresa al inicio.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Reintentar
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Ir al inicio
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: ({ context }) => loadCatalogs(context.queryClient),
  head: () => ({
    // Cada página define lo suyo con `pageHead`: aquí solo lo común y el título de respaldo.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "NexoCiudad | Una Huánuco más informada, más conectada" },
      {
        name: "description",
        content: "Información, servicios y comunidad para Huánuco, Amarilis y Pillco Marca.",
      },
      { name: "author", content: "NexoCiudad" },
      { name: "theme-color", content: "#0F1E3A" },
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:locale", content: "es_PE" },
      ...(import.meta.env["VITE_GOOGLE_SITE_VERIFICATION"]
        ? [
            {
              name: "google-site-verification",
              content: String(import.meta.env["VITE_GOOGLE_SITE_VERIFICATION"]),
            },
          ]
        : []),
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400..700&family=Montserrat:wght@600..800&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/nexociudad-mark.svg", type: "image/svg+xml" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundPage,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="es-PE" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
        <HeadContent />
      </head>
      {/* Si se activa Clarity, no ve ningún texto de la página. */}
      <body data-clarity-mask="true">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const catalogs = Route.useLoaderData();
  // El panel tiene su propio encabezado y menú.
  const inPanel = useRouterState({
    select: ({ matches }) => matches.some(({ routeId }) => routeId.startsWith("/panel")),
  });
  // Al entrar o salir del panel sin recargar, su modo claro u oscuro se pone o se quita.
  useLayoutEffect(applyPreferences, [inPanel]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <CityProvider catalogs={catalogs}>
        {inPanel ? (
          <Outlet />
        ) : (
          <AppShell>
            <Outlet />
          </AppShell>
        )}
        <Measurement />
      </CityProvider>
    </QueryClientProvider>
  );
}
