// Distritos y categorías que usan la navegación, los filtros y el selector.
import { queryOptions, type QueryClient } from "@tanstack/react-query";

import { fetchCatalogs, localCatalogs, type Catalogs } from "@/lib/nexociudad-api";

export const catalogsQuery = queryOptions({
  queryKey: ["catalogs"],
  queryFn: () => fetchCatalogs(),
  staleTime: 10 * 60_000,
});

/**
 * Para los `loader`. Si la base falla se usa la lista incluida en la app, para que la navegación
 * siga funcionando: son los nombres de las secciones, no contenido. El formulario de reportes no
 * usa este respaldo, porque necesita saber qué acepta la base.
 */
export async function loadCatalogs(queryClient: QueryClient): Promise<Catalogs> {
  try {
    return await queryClient.fetchQuery(catalogsQuery);
  } catch {
    return localCatalogs();
  }
}
