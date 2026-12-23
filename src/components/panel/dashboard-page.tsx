import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { fromLima } from "@/lib/lima-time";
import { auditActions, entityNames } from "@/lib/panel/audit";
import { EXPIRING_HOURS } from "@/lib/panel/closures";
import { dashboardPeriods, dashboardQuery, type Dashboard } from "@/lib/panel/dashboard";
import {
  editorialStatus,
  formatDate,
  formatDateTime,
  formatDuration,
  historyStatus,
  sourceStatus,
} from "@/lib/panel/format";
import { canOpen } from "@/lib/panel/permissions";

import { useAccess } from "./access";
import { Notice, QueryState } from "./panel-states";

export function DashboardPage({
  days,
  onChange,
}: {
  days: number;
  onChange: (days: number) => void;
}) {
  const dashboard = useQuery(dashboardQuery(days));
  return (
    <div className="nc-page nc-panel-page">
      <PageTitle
        title="Resumen"
        action={
          <div className="nc-panel-tabs" role="group" aria-label="Periodo">
            {dashboardPeriods.map((value) => (
              <Button
                key={value}
                type="button"
                variant={value === days ? "default" : "outline"}
                aria-pressed={value === days}
                onClick={() => onChange(value)}
              >
                {value} días
              </Button>
            ))}
          </div>
        }
      />
      <QueryState query={dashboard}>{(data) => <DashboardView data={data} />}</QueryState>
    </div>
  );
}

function Stat({
  label,
  value,
  note,
  attention = false,
  children,
}: {
  label: string;
  value: ReactNode;
  note?: string;
  /** Hay algo que atender: se destaca con icono además del color. */
  attention?: boolean;
  children?: ReactNode;
}) {
  return (
    <li className={`nc-panel-stat${attention ? " is-attention" : ""}`}>
      <span>
        {attention && <TriangleAlert aria-hidden="true" />}
        {label}
      </span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
      {children}
    </li>
  );
}

export function DashboardView({ data }: { data: Dashboard }) {
  const { roles } = useAccess();
  const now = useNow();
  const { reports, closures, content_in_review: content, captures } = data;
  const canReview = canOpen(roles, "reports");
  return (
    <>
      <p className="nc-panel-help">
        Datos de la base NEXOCIUDAD, actualizados el {formatDateTime(data.generated_at)}. Periodo:
        desde el {formatDate(data.since)}, hora de Perú. No cuenta los reportes marcados como
        prueba.
      </p>

      <section aria-labelledby="nc-ahora">
        <h2 id="nc-ahora" className="nc-panel-heading">
          Ahora
        </h2>
        <ul className="nc-panel-stats">
          {reports && (
            <>
              <Stat
                label="Reportes pendientes"
                value={reports.pending}
                attention={reports.pending > 0}
                {...(reports.oldest_open
                  ? {
                      note: `El más antiguo sin resolver espera desde hace ${formatDuration(now - Date.parse(reports.oldest_open))}`,
                    }
                  : {})}
              >
                {canReview && <Link to="/panel/comunidad">Revisar</Link>}
              </Stat>
              <Stat label="Reportes en revisión" value={reports.in_review}>
                {canReview && (
                  <Link to="/panel/comunidad" search={{ estado: "in_review" }}>
                    Ver
                  </Link>
                )}
              </Stat>
            </>
          )}
          {closures && (
            <>
              <Stat label="Cierres activos" value={closures.active}>
                {canReview && <Link to="/panel/cierres">Ver</Link>}
              </Stat>
              <Stat
                label="Cierres por caducar"
                value={closures.expiring}
                attention={closures.expiring > 0}
                note={`En las próximas ${EXPIRING_HOURS} horas`}
              >
                {canReview && (
                  <Link to="/panel/cierres" search={{ vista: "por-caducar" }}>
                    Ver
                  </Link>
                )}
              </Stat>
            </>
          )}
          {content && (
            <Stat
              label="Contenido en revisión"
              value={content.publications + content.events + content.services}
              note={`Publicaciones: ${content.publications} · Eventos: ${content.events} · Servicios: ${content.services}`}
            >
              <Link to="/panel/publicaciones" search={{ estado: "in_review" }}>
                Ver publicaciones
              </Link>
            </Stat>
          )}
          {captures && (
            <Stat
              label="Capturas de fuentes"
              value={captures.pending}
              note={`Pendientes o en curso. Con error en el periodo: ${captures.failed}`}
            >
              <Link to="/panel/fuentes">Ver fuentes</Link>
            </Stat>
          )}
        </ul>
      </section>

      {reports && (
        <section aria-labelledby="nc-periodo">
          <h2 id="nc-periodo" className="nc-panel-heading">
            Últimos {data.days} días
          </h2>
          <ul className="nc-panel-stats">
            <Stat label="Recibidos" value={reports.received} />
            <Stat label="Aprobados" value={reports.approved} />
            <Stat label="Rechazados" value={reports.rejected} />
            <Stat label="Caducados" value={reports.expired} />
            <Stat
              label="Espera media hasta la primera revisión"
              value={
                reports.first_review_minutes === null
                  ? "Sin datos"
                  : formatDuration(reports.first_review_minutes * 60_000)
              }
              note={
                reports.first_review_count === 0
                  ? "Ningún reporte del periodo tiene una revisión"
                  : `Sobre ${reports.first_review_count} de ${reports.received} recibidos`
              }
            />
          </ul>
          <p className="nc-panel-help">
            Aprobados, rechazados y caducados cuentan las decisiones del periodo, aunque el reporte
            llegara antes. Por eso no suman lo mismo que los recibidos.
          </p>
          {reports.received === 0 ? (
            <Notice
              title="Aún no hay reportes en este periodo"
              description="Los gráficos por día, distrito y tipo aparecerán cuando llegue el primero."
            />
          ) : (
            <div className="nc-panel-charts">
              <DayChart days={reports.by_day} />
              <BarList title="Recibidos por distrito" rows={reports.by_district} />
              <BarList title="Recibidos por tipo" rows={reports.by_category} />
            </div>
          )}
        </section>
      )}

      <section className="nc-panel-card">
        <h2>Actividad reciente del equipo</h2>
        {data.activity.length === 0 ? (
          <p className="nc-panel-help">Sin actividad en el periodo.</p>
        ) : (
          <ol className="nc-panel-timeline">
            {data.activity.map((item) => (
              <li key={item.id}>
                <p>
                  <strong>{item.actor ?? "Integrante"}</strong>{" "}
                  {(auditActions[item.action] ?? item.action).toLowerCase()} ·{" "}
                  {entityNames[item.entity] ?? item.entity}
                  {item.status && ` · ${activityStatus(item.entity, item.status)}`}
                </p>
                <time className="nc-panel-help" dateTime={item.at}>
                  {formatDateTime(item.at)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}

function activityStatus(entity: string, status: string): string {
  const labels: Record<string, { label: string }> =
    entity === "sources"
      ? sourceStatus
      : ["publications", "events", "services", "places"].includes(entity)
        ? editorialStatus
        : {};
  return labels[status]?.label ?? historyStatus(status) ?? status;
}

/** Barras horizontales con su cifra escrita: se leen igual sin color ni puntero. */
function BarList({ title, rows }: { title: string; rows: { name: string; total: number }[] }) {
  const max = Math.max(...rows.map((row) => row.total), 1);
  return (
    <figure className="nc-panel-card">
      <figcaption>{title}</figcaption>
      <ul className="nc-panel-bars">
        {rows.map((row) => (
          <li key={row.name}>
            <span>{row.name}</span>
            <span className="nc-panel-bar" aria-hidden="true">
              <i style={{ width: `${(row.total / max) * 100}%` }} />
            </span>
            <strong>{row.total}</strong>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** El día llega como AAAA-MM-DD en hora de Perú; el mediodía evita que cambie de fecha. */
const dayLabel = (day: string) => formatDate(fromLima(day, "12:00").toISOString());

function DayChart({ days }: { days: { day: string; total: number }[] }) {
  const max = Math.max(...days.map((item) => item.total), 1);
  const first = days[0];
  const last = days.at(-1);
  return (
    <figure className="nc-panel-card nc-panel-chart-wide">
      <figcaption>Recibidos por día</figcaption>
      <div className="nc-panel-days" aria-hidden="true">
        <span className="nc-panel-days-max">{max}</span>
        {days.map((item) => (
          <span
            key={item.day}
            className="nc-panel-day"
            data-tip={`${dayLabel(item.day)}: ${item.total}`}
          >
            <i style={{ height: `${(item.total / max) * 100}%` }} />
          </span>
        ))}
      </div>
      <div className="nc-panel-days-axis" aria-hidden="true">
        <span>{first && dayLabel(first.day)}</span>
        <span>{last && dayLabel(last.day)}</span>
      </div>
      <details>
        <summary>Ver los días con reportes en una tabla</summary>
        <table className="nc-panel-mini-table">
          <thead>
            <tr>
              <th scope="col">Día</th>
              <th scope="col">Recibidos</th>
            </tr>
          </thead>
          <tbody>
            {days
              .filter((item) => item.total > 0)
              .map((item) => (
                <tr key={item.day}>
                  <th scope="row">{dayLabel(item.day)}</th>
                  <td>{item.total}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
