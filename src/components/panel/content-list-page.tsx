import type { FormEvent, ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Plus, Search } from "lucide-react";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { DAY, fromLima } from "@/lib/lima-time";
import {
  contentFiltersSchema,
  contentListQuery,
  contentTypes,
  type ContentFilters,
  type ContentType,
} from "@/lib/panel/content";
import { editorialStatus, formatDateTime, verificationLevel } from "@/lib/panel/format";
import { hasRole } from "@/lib/panel/permissions";

import { useAccess } from "./access";
import { Notice, Pager, QueryState, StatusBadge, TestBadge } from "./panel-states";

/** Cancelado y finalizado son de la agenda; «en actualización», de las publicaciones. */
const statusesFor = (type: ContentType) =>
  Object.entries(editorialStatus).filter(([value]) =>
    value === "needs_update"
      ? [
          "publications",
          "campaigns",
          "facilities",
          "institutions",
          "procedures",
          "businesses",
          "incidents",
          "power",
          "works",
          "alerts",
          "transport",
          "terminals",
          "opportunities",
          "schools",
        ].includes(type)
      : type === "events" ||
        type === "campaigns" ||
        (type === "promotions" && value === "finished") ||
        (value !== "cancelled" && value !== "finished"),
  );

const PENDING = "pending_confirmation";

/** Una actividad sin hora de fin dura un día, como en la base. */
const isExpired = ({
  expires_at,
  starts_at,
}: {
  expires_at?: string | null | undefined;
  starts_at?: string | null | undefined;
}) => {
  const end = expires_at
    ? // Una fecha sin hora vale hasta el final de ese día, en hora de Perú.
      expires_at.length === 10
      ? fromLima(expires_at, "23:59", "59").getTime()
      : Date.parse(expires_at)
    : starts_at
      ? Date.parse(starts_at) + DAY
      : null;
  return end !== null && end <= Date.now();
};

export function ContentListPage({
  type,
  filters,
  onChange,
  intro,
}: {
  /** Pestañas o avisos bajo el título. */
  intro?: ReactNode;
  type: ContentType;
  filters: ContentFilters;
  onChange: (filters: ContentFilters) => void;
}) {
  const { roles } = useAccess();
  const config = contentTypes[type];
  const route = type === "groups" && filters.ruta === "negritos";
  const list = useQuery(contentListQuery(type, filters));

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    onChange(
      contentFiltersSchema.parse({
        estado: values.get("estado"),
        q: values.get("q") || undefined,
        ruta: filters.ruta,
        categoria: filters.categoria,
      }),
    );
  }

  return (
    <div className="nc-page nc-panel-page">
      <PageTitle
        title={route ? "Ruta de los Negritos" : filters.categoria ? "Salud" : config.plural}
        action={
          hasRole(roles, "admin", "editor") ? (
            <Button asChild>
              {route ? (
                <Link
                  to="/panel/cuadrillas/$id"
                  params={{ id: "nuevo" }}
                  search={{ ruta: "negritos" }}
                >
                  <Plus />
                  Nueva cuadrilla
                </Link>
              ) : (
                <Link to={`${config.path}/$id`} params={{ id: "nuevo" }}>
                  <Plus />
                  {config.create}
                </Link>
              )}
            </Button>
          ) : undefined
        }
      />
      {intro}
      <form
        key={`${filters.estado}-${filters.q ?? ""}`}
        className="nc-panel-filters"
        onSubmit={apply}
        aria-label={`Filtrar ${config.plural.toLowerCase()}`}
      >
        <label className="nc-form-field nc-panel-filter-search">
          <span>Buscar por título</span>
          <input name="q" type="search" maxLength={80} defaultValue={filters.q ?? ""} />
        </label>
        <label className="nc-form-field">
          <span>Estado</span>
          <select name="estado" defaultValue={filters.estado}>
            <option value="todos">Todos</option>
            {statusesFor(type).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
            {(type === "groups" || type === "events") && (
              <option value="por_confirmar">Pendiente de confirmación</option>
            )}
          </select>
        </label>
        <div className="nc-panel-filter-actions">
          <Button type="submit">
            <Search />
            Filtrar
          </Button>
        </div>
      </form>
      <QueryState query={list}>
        {({ rows, total }) => (
          <>
            {rows.length > 0 ? (
              <table className="nc-panel-table">
                <caption className="sr-only">{config.plural}</caption>
                <thead>
                  <tr>
                    <th scope="col">Título</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Verificación</th>
                    <th scope="col">Último cambio</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <th scope="row">
                        <Link to={`${config.path}/$id`} params={{ id: row.id }}>
                          {row.title}
                        </Link>
                        {row.is_demo && <TestBadge />}
                      </th>
                      <td data-label="Estado">
                        <StatusBadge {...editorialStatus[row.status]} />
                        {type === "groups" && row.confirmation === PENDING && (
                          <span className="nc-panel-help"> Por confirmar</span>
                        )}
                        {row.status === "published" && isExpired(row) && (
                          <span className="nc-panel-help"> Venció: ya no es pública</span>
                        )}
                      </td>
                      <td data-label="Verificación">{verificationLevel[row.verification]}</td>
                      <td data-label="Último cambio">{formatDateTime(row.updated_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Notice
                title="No hay nada aquí todavía"
                description="Lo que se publique desde aquí aparece en la web pública."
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
