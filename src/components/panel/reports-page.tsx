import type { FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { kindInfo, participationKinds } from "@/lib/community";
import { communityStatsQuery, topicsQuery } from "@/lib/panel/community";
import { reportStatus } from "@/lib/panel/format";
import { canOpen, hasRole } from "@/lib/panel/permissions";
import {
  catalogsQuery,
  reportFiltersSchema,
  reportsQuery,
  type ReportArea,
  type ReportFilters,
} from "@/lib/panel/reports";

import { isSecurityTopic } from "@/lib/security";

import { useAccess } from "./access";
import { Notice, Pager, QueryState } from "./panel-states";
import { ReportsTable } from "./reports-table";

type Props = { filters: ReportFilters; onChange: (filters: ReportFilters) => void };

/** Análisis ve solo los totales: la base no le entrega ninguna participación. */
export function ReportsPage(props: Props) {
  const { roles } = useAccess();
  const readsCases = canOpen(roles, "reports");
  const onlyIdeas = !hasRole(roles, "admin", "moderator", "verifier", "analyst");
  return (
    <div className="nc-page nc-panel-page">
      <PageTitle
        title="Comunidad"
        description={
          onlyIdeas
            ? "Ideas y avisos enviados por la ciudadanía. Nada se publica sin aprobación."
            : "Reportes, ideas, avisos y correcciones. Son privados: nada se publica sin aprobación."
        }
      />
      <CommunityTotals />
      {readsCases ? (
        <Inbox {...props} />
      ) : (
        <Notice
          tone="denied"
          title="Tu rol ve los totales, no los casos"
          description="Las participaciones pueden contener datos personales. Solo las abre quien las gestiona."
        />
      )}
    </div>
  );
}

/** La misma bandeja, solo con los reportes de Seguridad. */
export function SecurityReportsPage(props: Props) {
  return (
    <div className="nc-page nc-panel-page">
      <PageTitle
        title="Seguridad"
        description="Reportes privados de seguridad. NexoCiudad no investiga: revisa, orienta y deriva a la autoridad que corresponde."
      />
      <Inbox {...props} area="seguridad" />
    </div>
  );
}

function CommunityTotals() {
  const stats = useQuery(communityStatsQuery);
  return (
    <section aria-label="Totales sin contar las pruebas">
      <QueryState query={stats} rows={1}>
        {(data) => (
          <>
            <ul className="nc-panel-stats nc-panel-stats--status">
              {Object.entries(reportStatus).map(([status, { label }]) => (
                <li key={status} className="nc-panel-stat">
                  <span>{label}</span>
                  <strong>{data.by_status[status] ?? 0}</strong>
                </li>
              ))}
            </ul>
            <p className="nc-panel-help">
              {data.total === 1 ? "1 participación" : `${data.total} participaciones`} en total, sin
              contar las pruebas
              {participationKinds
                .filter((kind) => data.by_kind[kind])
                .map((kind) => ` · ${kindInfo[kind].plural}: ${data.by_kind[kind]}`)
                .join("")}
              {data.awaiting_info > 0 && ` · Esperan respuesta: ${data.awaiting_info}`}
            </p>
          </>
        )}
      </QueryState>
    </section>
  );
}

function Inbox({ filters, onChange, area }: Props & { area?: ReportArea }) {
  const { roles, userId } = useAccess();
  const reports = useQuery(reportsQuery(filters, userId, area));
  const { data: catalogs } = useQuery(catalogsQuery);
  const { data: topics } = useQuery(topicsQuery);
  const kinds = area
    ? (["report"] as const)
    : hasRole(roles, "admin", "moderator", "verifier")
      ? participationKinds
      : (["idea", "notice"] as const);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(
      [...new FormData(event.currentTarget)].filter(([, value]) => value !== ""),
    );
    onChange(reportFiltersSchema.parse(values));
  }

  return (
    <>
      {/* La clave reinicia los campos cuando los filtros cambian desde fuera, como al volver atrás. */}
      <form
        key={JSON.stringify({ ...filters, pagina: 1 })}
        className="nc-panel-filters"
        onSubmit={apply}
        aria-label="Filtrar participaciones"
      >
        <label className="nc-form-field nc-panel-filter-search">
          <span>Buscar</span>
          <input
            name="q"
            type="search"
            maxLength={80}
            defaultValue={filters.q ?? ""}
            placeholder="Calle o palabra de la descripción"
          />
        </label>
        <label className="nc-form-field">
          <span>Estado</span>
          <select name="estado" defaultValue={filters.estado}>
            {Object.entries(reportStatus).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
            <option value="todos">Todos</option>
          </select>
        </label>
        <label className="nc-form-field">
          <span>Distrito</span>
          <select
            key={catalogs ? "listo" : "vacio"}
            name="distrito"
            defaultValue={filters.distrito}
          >
            <option value="">Todos</option>
            {catalogs?.districts.map((district) => (
              <option key={district.id} value={district.id}>
                {district.name}
              </option>
            ))}
          </select>
        </label>
        {!area && (
          <label className="nc-form-field">
            <span>Tipo</span>
            <select name="clase" defaultValue={filters.clase}>
              <option value="">Todos</option>
              {kinds.map((kind) => (
                <option key={kind} value={kind}>
                  {kindInfo[kind].name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="nc-form-field">
          <span>Categoría</span>
          <select key={topics ? "listo" : "vacio"} name="tema" defaultValue={filters.tema}>
            <option value="">Todas</option>
            {kinds.map((kind) => (
              <optgroup key={kind} label={kindInfo[kind].plural}>
                {topics
                  ?.filter((topic) => topic.kind === kind && (!area || isSecurityTopic(topic.slug)))
                  .map((topic) => (
                    <option key={topic.slug} value={topic.slug}>
                      {topic.label}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="nc-form-field">
          <span>Responsable</span>
          <select name="responsable" defaultValue={filters.responsable}>
            <option value="">Cualquiera</option>
            <option value="mio">Yo</option>
            <option value="nadie">Sin asignar</option>
          </select>
        </label>
        <label className="nc-form-field">
          <span>Desde</span>
          <input name="desde" type="date" defaultValue={filters.desde} />
        </label>
        <label className="nc-form-field">
          <span>Hasta</span>
          <input name="hasta" type="date" defaultValue={filters.hasta} />
        </label>
        <label className="nc-form-field">
          <span>Orden</span>
          <select name="orden" defaultValue={filters.orden}>
            <option value="prioridad">Prioridad y antigüedad</option>
            <option value="antiguos">Más antiguos</option>
            <option value="recientes">Más recientes</option>
          </select>
        </label>
        <div className="nc-panel-filter-actions">
          <Button type="submit">
            <Search />
            Filtrar
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onChange(reportFiltersSchema.parse({}))}
          >
            Limpiar
          </Button>
        </div>
      </form>
      <QueryState query={reports}>
        {({ rows, total }) => (
          <>
            <p className="nc-panel-help" role="status">
              {total === 1 ? "1 resultado" : `${total} resultados`}
            </p>
            {rows.length > 0 ? (
              <ReportsTable rows={rows} caption="Participaciones según los filtros" area={area} />
            ) : (
              <Notice
                title="No hay participaciones con estos filtros"
                description={
                  filters.estado === "pending"
                    ? "No queda nada pendiente. Lo nuevo aparecerá aquí solo."
                    : "Prueba con otro estado, otra fecha o limpia los filtros."
                }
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
    </>
  );
}
