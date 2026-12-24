import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { closuresQuery, EXPIRING_HOURS, type ClosureRow } from "@/lib/panel/closures";
import { closureStatus, formatDateTime, formatDuration } from "@/lib/panel/format";
import { catalogsQuery, reportFiltersSchema, reportsQuery } from "@/lib/panel/reports";

import { Notice, Pager, QueryState, StatusBadge } from "./panel-states";
import { ReportsTable } from "./reports-table";

export const closureTabs = {
  recibidos: {
    label: "Recibidos",
    help: "Reportes de tránsito sin revisar. Todavía no son cierres ni se publican.",
  },
  "en-revision": {
    label: "En revisión",
    help: "Reportes de tránsito que el equipo está verificando. No se publican.",
  },
  activos: { label: "Activos", help: "Aprobados y vigentes. Son los únicos públicos." },
  "por-caducar": {
    label: "Por caducar",
    help: `Activos a los que les quedan ${EXPIRING_HOURS} horas o menos. Renuévalos si siguen cerrados.`,
  },
  archivo: { label: "Archivo", help: "Caducados o levantados. Ya no son públicos." },
} as const;
export type ClosureTab = keyof typeof closureTabs;

/** Un cierre vencido por fecha se muestra caducado aunque la base aún no lo haya marcado. */
export function effectiveClosureStatus(
  closure: { status: ClosureRow["status"]; expires_at: string },
  now: number,
) {
  return closure.status === "active" && Date.parse(closure.expires_at) <= now
    ? closureStatus.expired
    : closureStatus[closure.status];
}

export function ClosuresPage({
  tab,
  page,
  onChange,
}: {
  tab: ClosureTab;
  page: number;
  onChange: (tab: ClosureTab, page: number) => void;
}) {
  return (
    <div className="nc-page nc-panel-page">
      <PageTitle
        title="Cierres de calles"
        description="Un cierre dura 24 horas salvo que se indique otra vigencia. Al vencer deja de ser público solo."
      />
      <div className="nc-panel-tabs" role="group" aria-label="Situación">
        {Object.entries(closureTabs).map(([value, { label }]) => (
          <Button
            key={value}
            type="button"
            variant={value === tab ? "default" : "outline"}
            aria-pressed={value === tab}
            onClick={() => onChange(value as ClosureTab, 1)}
          >
            {label}
          </Button>
        ))}
      </div>
      <p className="nc-panel-help">{closureTabs[tab].help}</p>
      {tab === "recibidos" || tab === "en-revision" ? (
        <TrafficReports
          status={tab === "recibidos" ? "pending" : "in_review"}
          page={page}
          onPage={(next) => onChange(tab, next)}
        />
      ) : (
        <ClosureList view={tab} page={page} onPage={(next) => onChange(tab, next)} />
      )}
    </div>
  );
}

function TrafficReports({
  status,
  page,
  onPage,
}: {
  status: "pending" | "in_review";
  page: number;
  onPage: (page: number) => void;
}) {
  const catalogs = useQuery(catalogsQuery);
  const traffic = catalogs.data?.categories.find((category) => category.slug === "transito");
  const reports = useQuery({
    ...reportsQuery(
      reportFiltersSchema.parse({
        estado: status,
        orden: "antiguos",
        tipo: traffic?.id,
        pagina: page,
      }),
    ),
    enabled: traffic !== undefined,
  });
  return (
    <QueryState query={catalogs.error ? { ...reports, ...catalogs, data: undefined } : reports}>
      {({ rows, total }) => (
        <>
          {rows.length > 0 ? (
            <ReportsTable rows={rows} caption="Reportes de tránsito" />
          ) : (
            <Notice
              title="No hay reportes de tránsito aquí"
              description="Los que lleguen o cambien de estado aparecerán solos."
            />
          )}
          <Pager page={page} total={total} onChange={onPage} />
        </>
      )}
    </QueryState>
  );
}

function ClosureList({
  view,
  page,
  onPage,
}: {
  view: "activos" | "por-caducar" | "archivo";
  page: number;
  onPage: (page: number) => void;
}) {
  const closures = useQuery(closuresQuery(view, page));
  const now = useNow();
  return (
    <QueryState query={closures}>
      {({ rows, total }) => (
        <>
          {rows.length > 0 ? (
            <table className="nc-panel-table">
              <caption className="sr-only">Cierres: {closureTabs[view].label}</caption>
              <thead>
                <tr>
                  <th scope="col">Calle</th>
                  <th scope="col">Distrito</th>
                  <th scope="col">Motivo</th>
                  <th scope="col">Inicio</th>
                  <th scope="col">Vence</th>
                  <th scope="col">Estado</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const left = Date.parse(row.expires_at) - now;
                  return (
                    <tr key={row.id}>
                      <th scope="row">
                        <Link to="/panel/cierres/$id" params={{ id: row.id }}>
                          {row.street}
                        </Link>
                      </th>
                      <td data-label="Distrito">{row.district.name}</td>
                      <td data-label="Motivo">{row.reason}</td>
                      <td data-label="Inicio">{formatDateTime(row.starts_at)}</td>
                      <td data-label="Vence">
                        {formatDateTime(row.expires_at)}
                        {row.status === "active" && left > 0 && (
                          <small>quedan {formatDuration(left)}</small>
                        )}
                      </td>
                      <td data-label="Estado">
                        <StatusBadge {...effectiveClosureStatus(row, now)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <Notice
              title="No hay cierres en esta situación"
              description="Un cierre nace al aprobar un reporte como cierre de calle."
            />
          )}
          <Pager page={page} total={total} onChange={onPage} />
        </>
      )}
    </QueryState>
  );
}
