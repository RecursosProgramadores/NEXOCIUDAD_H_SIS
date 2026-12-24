import { createFileRoute, Link, stripSearchParams } from "@tanstack/react-router";

import { RequireModule } from "@/components/panel/access";
import { ContentListPage } from "@/components/panel/content-list-page";
import { contentFiltersSchema } from "@/lib/panel/filters";

export const Route = createFileRoute("/panel/publicaciones/")({
  validateSearch: contentFiltersSchema,
  search: { middlewares: [stripSearchParams({ estado: "todos", pagina: 1 })] },
  head: () => ({ meta: [{ title: "Publicaciones | Panel NexoCiudad" }] }),
  component: Publicaciones,
});

const inbox = [
  ["todos", "Todas"],
  ["draft", "Borradores"],
  ["in_review", "Por revisar"],
  ["approved", "Listas para publicar"],
  ["published", "Publicadas"],
  ["needs_update", "En actualización"],
] as const;

function Publicaciones() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RequireModule module="publications">
      <ContentListPage
        type="publications"
        filters={filters}
        intro={
          <nav className="nc-panel-tabs" aria-label="Bandeja de noticias">
            {inbox.map(([estado, label]) => (
              <Link
                key={estado}
                to="/panel/publicaciones"
                search={{ estado }}
                aria-current={filters.estado === estado ? "page" : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
        }
        onChange={(search) => void navigate({ search })}
      />
    </RequireModule>
  );
}
