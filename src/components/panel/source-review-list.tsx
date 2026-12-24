import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { FilePlus2 } from "lucide-react";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { formatDateTime, proposalStatus } from "@/lib/panel/format";
import { hasRole } from "@/lib/panel/permissions";
import { catalogsQuery } from "@/lib/panel/reports";
import {
  proposalListQuery,
  reviewFiltersSchema,
  type ReviewFilters,
} from "@/lib/panel/source-review";
import { sourcesQuery } from "@/lib/panel/sources";

import { useAccess } from "./access";
import { Notice, Pager, QueryState, StatusBadge } from "./panel-states";
import { useTeamName } from "./review-history";

export function SourceReviewList({
  filters,
  onChange,
}: {
  filters: ReviewFilters;
  onChange: (filters: ReviewFilters) => void;
}) {
  const { roles } = useAccess();
  const list = useQuery(proposalListQuery(filters));
  const sources = useQuery(sourcesQuery);
  const catalogs = useQuery(catalogsQuery).data;
  const teamName = useTeamName();
  const change = (name: string, value: string) =>
    onChange(reviewFiltersSchema.parse({ ...filters, pagina: 1, [name]: value || undefined }));

  return (
    <div className="nc-page nc-panel-page">
      <PageTitle
        title="Fuentes por revisar"
        description="Cada captura espera aquí a que una persona la compare con el original. Nada se publica solo."
        action={
          hasRole(roles, "admin", "source_operator") ? (
            <Button asChild>
              <Link to="/panel/fuentes/captura">
                <FilePlus2 />
                Registrar captura
              </Link>
            </Button>
          ) : undefined
        }
      />
      <div className="nc-panel-filters" role="group" aria-label="Filtrar capturas">
        <label className="nc-form-field">
          <span>Estado</span>
          <select value={filters.estado} onChange={(event) => change("estado", event.target.value)}>
            <option value="todos">Todos</option>
            {Object.entries(proposalStatus).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="nc-form-field">
          <span>Fuente</span>
          <select
            value={filters.fuente ?? ""}
            onChange={(event) => change("fuente", event.target.value)}
          >
            <option value="">Todas</option>
            {(sources.data ?? []).map((source) => (
              <option key={source.id} value={source.id}>
                {source.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <QueryState query={list}>
        {({ rows, total }) => (
          <>
            {rows.length > 0 ? (
              <table className="nc-panel-table">
                <caption className="sr-only">Capturas para revisar</caption>
                <thead>
                  <tr>
                    <th scope="col">Título</th>
                    <th scope="col">Fuente</th>
                    <th scope="col">Categoría y distrito</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Capturada</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ id, content, ...row }) => (
                    <tr key={id}>
                      <th scope="row">
                        <Link to="/panel/revision/$id" params={{ id }}>
                          {content.title || "Sin título"}
                        </Link>
                        {(row.capture?.revision ?? 1) > 1 && (
                          <small>Cambió en la fuente: revisión {row.capture?.revision}</small>
                        )}
                      </th>
                      <td data-label="Fuente">{row.source?.name ?? "Sin fuente"}</td>
                      <td data-label="Tema">
                        {catalogs?.categories.find(({ slug }) => slug === content.category)
                          ?.short_title ?? content.category}
                        <small>
                          {content.district
                            ? (catalogs?.districts.find(({ slug }) => slug === content.district)
                                ?.name ?? content.district)
                            : "Toda la ciudad"}
                        </small>
                      </td>
                      <td data-label="Estado">
                        <StatusBadge {...proposalStatus[row.status]} />
                      </td>
                      <td data-label="Capturada">
                        {formatDateTime(row.created_at)}
                        <small>{teamName(row.created_by)}</small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Notice
                title={
                  filters.estado === "pending"
                    ? "Nada por revisar"
                    : "No hay capturas con este filtro"
                }
                description="Las capturas nuevas aparecen aquí en cuanto alguien las registra."
              />
            )}
            <Pager
              page={filters.pagina}
              total={total}
              onChange={(pagina) => onChange({ ...filters, pagina })}
            />
          </>
        )}
      </QueryState>
    </div>
  );
}
