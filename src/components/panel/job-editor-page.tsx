import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { jobValidities, jobValidity, reportReasons } from "@/lib/jobs";
import { editorialStatus, formatDateTime } from "@/lib/panel/format";
import {
  changeJobStatus,
  jobActions,
  jobChecks,
  jobDetailQuery,
  jobFieldNames,
  jobHistoryLabels,
  jobHistoryQuery,
  jobReportsQuery,
  resolveJobReport,
  type JobAction,
  type JobDetail,
} from "@/lib/panel/jobs";
import { canEditContent, hasRole } from "@/lib/panel/permissions";

import { useAccess } from "./access";
import { DecisionDialog, type DecisionCopy } from "./decision-dialog";
import { JobForm } from "./job-form";
import { validityTone } from "./jobs-list-page";
import { Fact, Notice, QueryState, StatusBadge, TestBadge } from "./panel-states";
import { useTeamName } from "./review-history";

const actionCopy: Record<JobAction, DecisionCopy & { done: string; needsNote?: boolean }> = {
  submit: {
    title: "Enviar a revisión",
    description: "Una persona verificadora la comprobará en la fuente.",
    confirm: "Enviar a revisión",
    done: "Enviada a revisión",
  },
  return: {
    title: "Devolver a borrador",
    description: "Se podrá corregir y perderá la aprobación que tuviera.",
    confirm: "Devolver a borrador",
    done: "Devuelta a borrador",
    needsNote: true,
  },
  approve: {
    title: "Aprobar",
    description: "Marca solo lo que comprobaste tú en la fuente. Aún no se publica.",
    confirm: "Aprobar",
    done: "Aprobada",
  },
  publish: {
    title: "Publicar",
    description: "Aparecerá en la web pública y cualquier persona podrá verla.",
    confirm: "Publicar",
    done: "Publicada",
  },
  reject: {
    title: "Rechazar",
    description: "Pasa al archivo y no se publica. Se puede recuperar como borrador.",
    confirm: "Rechazar",
    done: "Rechazada",
    needsNote: true,
    destructive: true,
  },
  archive: {
    title: "Archivar",
    description: "Dejará de ser pública. No se borra y se puede recuperar como borrador.",
    confirm: "Archivar",
    done: "Archivada",
    destructive: true,
  },
  expire: {
    title: "Marcar vencida",
    description: "Pasa al archivo histórico y deja de ser pública de inmediato.",
    confirm: "Marcar vencida",
    done: "Marcada como vencida",
    needsNote: true,
    destructive: true,
  },
  restore: {
    title: "Recuperar como borrador",
    description: "Vuelve a empezar el circuito: habrá que revisarla y aprobarla otra vez.",
    confirm: "Recuperar",
    done: "Recuperada como borrador",
  },
};

export function JobEditorPage({
  id,
  copyFrom,
  onCreated,
}: {
  id: string;
  copyFrom?: string | undefined;
  onCreated: (id: string) => void;
}) {
  const { roles } = useAccess();
  const isNew = id === "nuevo";
  const wanted = isNew ? copyFrom : id;
  const detail = useQuery({ ...jobDetailQuery(wanted ?? ""), enabled: wanted !== undefined });
  const canCreate = hasRole(roles, "admin", "editor", "verifier");
  return (
    <div className="nc-page nc-panel-page">
      <Link to="/panel/empleos" className="nc-panel-back">
        <ArrowLeft aria-hidden="true" />
        Volver a empleos
      </Link>
      {!isNew && <QueryState query={detail}>{(row) => <JobEditor row={row} />}</QueryState>}
      {isNew && !canCreate && (
        <Notice
          tone="denied"
          heading="h1"
          title="Tu rol no puede registrar oportunidades"
          description="Pueden hacerlo editores, verificadores y administradores."
        />
      )}
      {isNew && canCreate && (
        <>
          <PageTitle
            title={copyFrom ? "Duplicar oportunidad" : "Nueva oportunidad"}
            description={
              copyFrom
                ? "Copia los datos comunes. Completa el código y las fechas de la nueva convocatoria."
                : "Se guarda como borrador privado."
            }
          />
          {copyFrom ? (
            <QueryState query={detail}>
              {(row) => <JobForm template={row} onCreated={onCreated} />}
            </QueryState>
          ) : (
            <JobForm onCreated={onCreated} />
          )}
        </>
      )}
    </div>
  );
}

function JobEditor({ row }: { row: JobDetail }) {
  const { roles, userId } = useAccess();
  const queryClient = useQueryClient();
  const teamName = useTeamName();
  const [action, setAction] = useState<JobAction | null>(null);
  const [dirty, setDirty] = useState(false);
  const isAuthor = row.created_by === userId;
  const validity = jobValidity(row);
  const works = hasRole(roles, "admin", "editor", "verifier");
  const actions = jobActions(roles, row, isAuthor).filter(
    (item) => !(item === "publish" && row.is_demo),
  );
  const sourceOff = row.source?.status !== "enabled";
  const evidence = row.capture?.evidence as { notes?: string } | null | undefined;
  return (
    <>
      <PageTitle
        title={row.title}
        description={row.employer}
        action={
          <span className="nc-panel-badges">
            {row.is_demo && <TestBadge />}
            <StatusBadge {...editorialStatus[row.status]} />
            <StatusBadge label={jobValidities[validity]} tone={validityTone[validity]} />
          </span>
        }
      />
      <div className="nc-panel-columns">
        <JobForm
          // Una versión nueva de la fila reinicia el formulario con lo guardado.
          key={row.updated_at}
          row={row}
          readOnly={!canEditContent(roles, row.status)}
          onDirty={setDirty}
          onCreated={() => undefined}
        />
        <div>
          <section className="nc-panel-card nc-panel-actions" aria-label="Circuito editorial">
            <h2>Siguiente paso</h2>
            {dirty && (
              <p className="nc-panel-help" role="status">
                Guarda o descarta los cambios antes de cambiar el estado.
              </p>
            )}
            {validity === "expired" && row.status !== "archived" && (
              <p className="nc-panel-help">Ya venció: no se puede aprobar ni publicar.</p>
            )}
            {sourceOff && (
              <p className="nc-panel-help">
                La fuente no está habilitada: no se puede aprobar ni publicar.
              </p>
            )}
            {row.is_demo && row.status === "approved" && (
              <p className="nc-panel-help">Es una prueba: no se puede publicar.</p>
            )}
            {actions.map((item, index) => (
              <Button
                key={item}
                type="button"
                variant={index === 0 && !actionCopy[item].destructive ? "default" : "outline"}
                className={actionCopy[item].destructive ? "nc-panel-reject" : ""}
                disabled={dirty || (sourceOff && (item === "approve" || item === "publish"))}
                onClick={() => setAction(item)}
              >
                {actionCopy[item].title}
              </Button>
            ))}
            {actions.length === 0 && (
              <p className="nc-panel-help">Tu rol no puede cambiar el estado ahora.</p>
            )}
            {row.status === "in_review" &&
              isAuthor &&
              hasRole(roles, "verifier") &&
              !roles.includes("admin") && (
                <p className="nc-panel-help">
                  La registraste tú, así que debe aprobarla otra persona.
                </p>
              )}
            {works && (
              <Button asChild variant="ghost">
                <Link to="/panel/empleos/$id" params={{ id: "nuevo" }} search={{ desde: row.id }}>
                  <Copy />
                  Duplicar como borrador
                </Link>
              </Button>
            )}
          </section>
          <section className="nc-panel-card">
            <h2>Control</h2>
            <dl className="nc-panel-facts">
              <Fact label="Fuente">{row.source?.name ?? "Sin acceso"}</Fact>
              <Fact label="Fecha de captura">{formatDateTime(row.created_at)}</Fact>
              <Fact label="Registró">{teamName(row.created_by)}</Fact>
              <Fact label="Última revisión">
                {row.reviewed_at ? formatDateTime(row.reviewed_at) : "Sin revisar"}
              </Fact>
              <Fact label="Responsable">
                {row.reviewed_by ? teamName(row.reviewed_by) : "Sin asignar"}
              </Fact>
              <Fact label="Cierre">
                {row.closes_at ? formatDateTime(row.closes_at) : jobValidities.unknown}
              </Fact>
            </dl>
            <div className="nc-panel-form-actions">
              <Button asChild variant="outline">
                <a href={row.source_url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink />
                  Revisar en la fuente
                  <span className="sr-only"> (se abre en otra pestaña)</span>
                </a>
              </Button>
              {row.status === "published" && validity !== "expired" && (
                <Button asChild variant="ghost">
                  <Link to="/empleo/$slug" params={{ slug: row.slug }}>
                    Ver en la web
                  </Link>
                </Button>
              )}
            </div>
          </section>
          {works && <JobReports id={row.id} />}
          {row.capture && (
            <section className="nc-panel-card">
              <h2>Original</h2>
              <p className="nc-panel-text">
                {row.capture.original_text ?? "No se pegó el texto original."}
              </p>
              {evidence?.notes && <p className="nc-panel-help">Notas: {evidence.notes}</p>}
            </section>
          )}
          <JobHistory id={row.id} />
        </div>
      </div>
      {action && (
        <DecisionDialog
          copy={actionCopy[action]}
          askReason={false}
          onClose={() => setAction(null)}
          onConfirm={async (form) => {
            await changeJobStatus(row, action, form);
            toast.success(actionCopy[action].done);
            void queryClient.invalidateQueries({ queryKey: ["panel"] });
          }}
        >
          {action === "approve" && (
            <fieldset className="nc-panel-checks">
              <legend>Comprobaciones</legend>
              {Object.entries(jobChecks).map(([value, label]) => (
                <label key={value} className="nc-panel-check">
                  <input name="checks" type="checkbox" value={value} required />
                  <span>{label}</span>
                </label>
              ))}
            </fieldset>
          )}
          {action === "approve" && isAuthor ? (
            <NoteField
              label="Por qué apruebas lo que registraste tú"
              help="Quedará señalado en la auditoría."
              min={10}
            />
          ) : (
            <NoteField
              label={actionCopy[action].needsNote ? "Motivo" : "Nota"}
              min={actionCopy[action].needsNote ? 5 : 0}
            />
          )}
        </DecisionDialog>
      )}
    </>
  );
}

function NoteField({
  label,
  help = "Queda en el historial del equipo. No incluyas datos personales.",
  min,
}: {
  label: string;
  help?: string;
  min: number;
}) {
  return (
    <label className="nc-form-field">
      <span>
        {label} {min > 0 ? <b>*</b> : <small>OPCIONAL</small>}
      </span>
      <Textarea name="note" rows={3} required={min > 0} minLength={min} maxLength={1000} />
      <small>{help}</small>
    </label>
  );
}

function JobReports({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const reports = useQuery(jobReportsQuery(id));
  const teamName = useTeamName();
  const [attending, setAttending] = useState<string | null>(null);
  if (reports.data?.length === 0) return null;
  return (
    <section className="nc-panel-card">
      <h2>Avisos del público</h2>
      <QueryState query={reports} rows={1}>
        {(rows) => (
          <ol className="nc-panel-timeline">
            {rows.map((row) => (
              <li key={row.id}>
                <p>
                  <strong>{reportReasons[row.reason as keyof typeof reportReasons]}</strong> ·{" "}
                  <time dateTime={row.created_at}>{formatDateTime(row.created_at)}</time>
                </p>
                {row.detail && <p>{row.detail}</p>}
                {row.resolved_at ? (
                  <p className="nc-panel-help">
                    Atendido por {teamName(row.resolved_by)}, {formatDateTime(row.resolved_at)}
                  </p>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setAttending(row.id)}
                  >
                    Marcar como atendido
                  </Button>
                )}
              </li>
            ))}
          </ol>
        )}
      </QueryState>
      {attending && (
        <DecisionDialog
          copy={{
            title: "Marcar como atendido",
            description: "Comprueba antes la fuente. Si venció, márcala como vencida.",
            confirm: "Guardar",
          }}
          askReason={false}
          onClose={() => setAttending(null)}
          onConfirm={async (form) => {
            await resolveJobReport(attending, String(form.get("note") ?? ""));
            toast.success("Aviso atendido");
            void queryClient.invalidateQueries({ queryKey: ["panel", "jobs"] });
          }}
        >
          <NoteField label="Qué comprobaste" min={5} />
        </DecisionDialog>
      )}
    </section>
  );
}

function JobHistory({ id }: { id: string }) {
  const history = useQuery(jobHistoryQuery(id));
  const teamName = useTeamName();
  return (
    <section className="nc-panel-card">
      <h2>Historial</h2>
      <QueryState query={history} rows={2}>
        {(rows) => (
          <ol className="nc-panel-timeline">
            {rows.map((row) => (
              <li key={row.id}>
                <p>
                  <strong>{jobHistoryLabels[row.action] ?? row.action}</strong> ·{" "}
                  {teamName(row.actor_id)} ·{" "}
                  <time dateTime={row.created_at}>{formatDateTime(row.created_at)}</time>
                </p>
                {row.changed.length > 0 && (
                  <p className="nc-panel-help">
                    Cambió: {row.changed.map((field) => jobFieldNames[field] ?? field).join(", ")}
                  </p>
                )}
                {row.note && <p>{row.note}</p>}
                {row.checks.length > 0 && (
                  <p className="nc-panel-help">Confirmó las {row.checks.length} comprobaciones.</p>
                )}
              </li>
            ))}
          </ol>
        )}
      </QueryState>
    </section>
  );
}
