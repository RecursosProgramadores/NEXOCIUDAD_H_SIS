import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { auditActions, auditQuery, decisionsQuery, entityNames } from "@/lib/panel/audit";
import { formatDateTime, reviewAction } from "@/lib/panel/format";
import { hasRole } from "@/lib/panel/permissions";

import { useAccess } from "./access";
import { Notice, Pager, QueryState, TestBadge } from "./panel-states";
import { describeChange, useTeamName } from "./review-history";

export type HistoryTab = "decisiones" | "registro";

export function HistoryPage({
  tab,
  page,
  onChange,
}: {
  tab: HistoryTab;
  page: number;
  onChange: (tab: HistoryTab, page: number) => void;
}) {
  const isAdmin = hasRole(useAccess().roles, "admin");
  const current = isAdmin ? tab : "decisiones";
  return (
    <div className="nc-page nc-panel-page">
      <PageTitle
        title={current === "registro" ? "Auditoría" : "Historial"}
        description="Quién decidió qué, cuándo y por qué. Nadie puede editarlo ni borrarlo desde el panel."
      />
      {isAdmin && (
        <div className="nc-panel-tabs" role="group" aria-label="Tipo de historial">
          {(["decisiones", "registro"] as const).map((value) => (
            <Button
              key={value}
              type="button"
              variant={value === current ? "default" : "outline"}
              aria-pressed={value === current}
              onClick={() => onChange(value, 1)}
            >
              {value === "decisiones" ? "Decisiones" : "Registro técnico"}
            </Button>
          ))}
        </div>
      )}
      {current === "decisiones" ? (
        <Decisions page={page} onPage={(next) => onChange(current, next)} />
      ) : (
        <AuditLog page={page} onPage={(next) => onChange(current, next)} />
      )}
    </div>
  );
}

function Decisions({ page, onPage }: { page: number; onPage: (page: number) => void }) {
  const decisions = useQuery(decisionsQuery(page));
  const teamName = useTeamName();
  return (
    <QueryState query={decisions}>
      {({ rows, total }) => (
        <>
          {rows.length > 0 ? (
            <table className="nc-panel-table">
              <caption className="sr-only">Decisiones sobre reportes y cierres</caption>
              <thead>
                <tr>
                  <th scope="col">Caso</th>
                  <th scope="col">Decisión</th>
                  <th scope="col">Persona</th>
                  <th scope="col">Motivo</th>
                  <th scope="col">Fecha</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">
                      {row.report_id ? (
                        <Link to="/panel/comunidad/$id" params={{ id: row.report_id }}>
                          {row.report?.street_reference ?? "Reporte"}
                        </Link>
                      ) : (
                        <Link to="/panel/cierres/$id" params={{ id: row.road_closure_id ?? "" }}>
                          {row.closure?.street ?? "Cierre"}
                        </Link>
                      )}
                      {row.report?.is_test && <TestBadge />}
                    </th>
                    <td data-label="Decisión">
                      {reviewAction[row.action]}
                      <small>{describeChange(row)}</small>
                    </td>
                    <td data-label="Persona">{teamName(row.reviewer_id)}</td>
                    <td data-label="Motivo">
                      {row.reason}
                      {row.comment && <small>Comentario: {row.comment}</small>}
                      {row.evidence && <small>Evidencia: {row.evidence}</small>}
                    </td>
                    <td data-label="Fecha">{formatDateTime(row.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Notice
              title="Todavía no hay decisiones"
              description="Aparecerán aquí al revisar reportes o cambiar cierres."
            />
          )}
          <Pager page={page} total={total} onChange={onPage} />
        </>
      )}
    </QueryState>
  );
}

function describeAudit(changes: unknown): string {
  if (typeof changes !== "object" || changes === null) return "";
  const { status, role, columns, self_approval } = changes as {
    self_approval?: boolean;
    status?: { from: string | null; to: string | null };
    role?: string;
    columns?: string[];
  };
  return [
    self_approval && "aprobó su propio contenido",
    status && `estado: ${status.from ?? "nuevo"} → ${status.to ?? "retirado"}`,
    role && `rol: ${role}`,
    columns?.length && `campos: ${columns.join(", ")}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

function AuditLog({ page, onPage }: { page: number; onPage: (page: number) => void }) {
  const audit = useQuery(auditQuery(page));
  const teamName = useTeamName();
  return (
    <>
      <p className="nc-panel-help">
        Guarda qué cambió, no los valores. «Sistema» son tareas automáticas o cambios hechos desde
        Supabase.
      </p>
      <QueryState query={audit}>
        {({ rows, total }) => (
          <>
            {rows.length > 0 ? (
              <table className="nc-panel-table">
                <caption className="sr-only">Registro técnico de cambios</caption>
                <thead>
                  <tr>
                    <th scope="col">Cambio</th>
                    <th scope="col">Persona</th>
                    <th scope="col">Detalle</th>
                    <th scope="col">Fecha</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <th scope="row">
                        {auditActions[row.action] ?? row.action} ·{" "}
                        {entityNames[row.entity] ?? row.entity}
                      </th>
                      <td data-label="Persona">{teamName(row.actor_id)}</td>
                      <td data-label="Detalle">
                        {describeAudit(row.changes)}
                        <small>{row.entity_id}</small>
                      </td>
                      <td data-label="Fecha">{formatDateTime(row.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Notice title="Sin registros" description="Todavía no hay cambios guardados." />
            )}
            <Pager page={page} total={total} onChange={onPage} />
          </>
        )}
      </QueryState>
    </>
  );
}
