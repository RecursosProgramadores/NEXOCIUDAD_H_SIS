import { useQuery } from "@tanstack/react-query";

import { formatDateTime, historyStatus, reviewAction } from "@/lib/panel/format";
import { historyQuery, teamQuery, type HistoryRow } from "@/lib/panel/reports";

import { QueryState } from "./panel-states";
import { priorityNames } from "./reports-table";

/** «De Pendiente a Aprobado», «Vence el…». Omite lo que no se guardó. */
export function describeChange(row: HistoryRow): string {
  const from = historyStatus(row.previous_status);
  const to = historyStatus(row.new_status);
  const parts = [];
  if (from && to && from !== to) parts.push(`De ${from} a ${to}`);
  else if (to) parts.push(`Sigue ${to}`);
  if (row.action === "set_priority") {
    const { from: before, to: after } = row.details as { from?: number; to?: number };
    parts.push(`Prioridad: de ${priorityNames[before ?? 0]} a ${priorityNames[after ?? 0]}`);
  }
  if (row.new_expires_at) parts.push(`vence el ${formatDateTime(row.new_expires_at)}`);
  return parts.join(" · ");
}

function assignee(row: HistoryRow, teamName: ReturnType<typeof useTeamName>) {
  const { to } = row.details as { to?: string | null };
  return to ? teamName(to) : "nadie";
}

export function useTeamName() {
  const { data } = useQuery(teamQuery);
  return (id: string | null) => (id ? (data?.get(id) ?? "Integrante") : "Sistema");
}

export function ReviewHistory(target: { reportId?: string; closureId?: string | null }) {
  const history = useQuery(historyQuery(target));
  const teamName = useTeamName();
  return (
    <section className="nc-panel-card">
      <h2>Historial de decisiones</h2>
      <QueryState query={history} rows={2}>
        {(rows) =>
          rows.length === 0 ? (
            <p className="nc-panel-help">Todavía no hay decisiones sobre este caso.</p>
          ) : (
            <ol className="nc-panel-timeline">
              {rows.map((row) => (
                <li key={row.id}>
                  <p>
                    <strong>{reviewAction[row.action]}</strong> · {teamName(row.reviewer_id)} ·{" "}
                    <time dateTime={row.created_at}>{formatDateTime(row.created_at)}</time>
                  </p>
                  <p className="nc-panel-help">{describeChange(row)}</p>
                  <p>{row.reason}</p>
                  {row.action === "assign" && (
                    <p className="nc-panel-help">Responsable: {assignee(row, teamName)}</p>
                  )}
                  {row.comment && <p className="nc-panel-help">Comentario: {row.comment}</p>}
                  {row.evidence && <p className="nc-panel-help">Evidencia: {row.evidence}</p>}
                </li>
              ))}
            </ol>
          )
        }
      </QueryState>
    </section>
  );
}
