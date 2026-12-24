import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

// El orden de los plugins importa: TanStack Start va antes que Nitro y que React.
// Nunca uses ssr.external ni resolve.external, ni comprimas las respuestas: lo hace el alojamiento.
export default defineConfig(({ command, mode }) => ({
  // Solo este equipo: sin `host`, el servidor podría quedar abierto a la red.
  server: {
    host: "127.0.0.1",
    port: 8090,
    watch: { awaitWriteFinish: { stabilityThreshold: 1000, pollInterval: 100 } },
  },
  css: { transformer: "lightningcss" },
  resolve: {
    alias: { "@": `${process.cwd()}/src` },
    dedupe: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "@tanstack/react-query",
      "@tanstack/query-core",
    ],
  },
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-dom/client",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
    ],
    ignoreOutdatedRequests: true,
  },
  // `build:dev` compila React en modo desarrollo.
  ...(command === "build" && mode === "development"
    ? { environments: { client: { define: { "process.env.NODE_ENV": '"development"' } } } }
    : {}),
  plugins: [
    tailwindcss(),
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({
      // src/server.ts envuelve el servidor para tratar los errores.
      server: { entry: "server" },
      // El código de servidor no puede llegar al navegador.
      importProtection: {
        behavior: "error",
        client: { files: ["**/server/**"], specifiers: ["server-only"] },
      },
    }),
    // Nitro detecta Vercel; Cloudflare solo se usa si no detecta ningún destino.
    ...(command === "build" ? [nitro({ defaultPreset: "cloudflare-module" })] : []),
    react(),
  ],
}));
