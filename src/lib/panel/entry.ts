// Entrada al panel. La ruta la pide con `import()`: quien visita la web pública no la descarga.
import type { QueryClient } from "@tanstack/react-query";

import { PanelError } from "./errors";
import { accessQuery } from "./session";

/** Prepara las consultas del panel y comprueba la sesión. `null` si no hay ninguna válida. */
export function enterPanel(queryClient: QueryClient) {
  queryClient.setQueryDefaults(["panel"], {
    // Un permiso denegado no se arregla repitiendo la petición.
    retry: (failures, error) =>
      failures < 2 && !(error instanceof PanelError && ["auth", "permission"].includes(error.kind)),
  });
  return queryClient.fetchQuery(accessQuery);
}
