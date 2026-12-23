import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CalendarPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { auditActions } from "@/lib/panel/audit";
import { confirmationNames, groupDatesQuery, recordHistoryQuery } from "@/lib/panel/content";
import { describeCultureChange } from "@/lib/panel/culture-history";
import { editorialStatus, formatDateTime } from "@/lib/panel/format";
import { hasRole } from "@/lib/panel/permissions";

import { useAccess } from "./access";
import { QueryState, StatusBadge } from "./panel-states";
import { useTeamName } from "./review-history";

/** Fechas enlazadas a la ficha y su historial de cambios. */
export function CultureRecord({ id }: { id: string }) {
  const { roles } = useAccess();
  const dates = useQuery(groupDatesQuery(id));
  return (
    <>
      <section className="nc-panel-card" aria-labelledby="fechas-ficha">
        <h2 id="fechas-ficha">Fechas en la Agenda</h2>
        <QueryState query={dates} rows={1}>
          {(rows) =>
            rows.length ? (
              <ul className="nc-panel-record">
                {rows.map((date) => (
                  <li key={date.id}>
                    <Link to="/panel/eventos/$id" params={{ id: date.id }}>
                      {formatDateTime(date.starts_at)} · {date.title}
                    </Link>
                    <StatusBadge {...editorialStatus[date.status]} />
                    <span className="nc-panel-help">
                      {confirmationNames[date.confirmation as keyof typeof confirmationNames]}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="nc-panel-help">
                Fecha por confirmar. Añade una solo cuando la organización la confirme: saldrá en la
                Agenda y en el mapa después de aprobarla y publicarla.
              </p>
            )
          }
        </QueryState>
        {hasRole(roles, "admin", "editor") && (
          <Button asChild variant="outline">
            <Link to="/panel/eventos/$id" params={{ id: "nuevo" }} search={{ ficha: id }}>
              <CalendarPlus />
              Añadir una fecha
            </Link>
          </Button>
        )}
      </section>
      <RecordHistory entity="cultural_groups" id={id} />
    </>
  );
}

/** Quién cambió la ficha y qué campos. */
export function RecordHistory({
  entity,
  id,
}: {
  entity: Parameters<typeof recordHistoryQuery>[0];
  id: string;
}) {
  const { roles } = useAccess();
  const teamName = useTeamName();
  const readsHistory = hasRole(roles, "admin", "editor", "verifier");
  const history = useQuery({ ...recordHistoryQuery(entity, id), enabled: readsHistory });
  if (!readsHistory) return null;
  return (
    <section className="nc-panel-card" aria-labelledby="historial-ficha">
      <h2 id="historial-ficha">Historial de cambios</h2>
      <QueryState query={history} rows={2}>
        {(rows) =>
          rows.length ? (
            <ol className="nc-panel-record">
              {rows.map((entry) => (
                <li key={entry.id}>
                  <strong>
                    {auditActions[entry.action] ?? entry.action} {teamName(entry.actor_id)}
                  </strong>
                  <time dateTime={entry.created_at}>{formatDateTime(entry.created_at)}</time>
                  <span className="nc-panel-help">{describeCultureChange(entry.changes)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="nc-panel-help">Sin cambios registrados.</p>
          )
        }
      </QueryState>
    </section>
  );
}
