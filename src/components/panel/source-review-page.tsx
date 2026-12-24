import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { changeStatus, contentDetailQuery } from "@/lib/panel/content";
import { editorialStatus, formatDateTime, proposalStatus, sourceStatus } from "@/lib/panel/format";
import { canOpen, hasRole } from "@/lib/panel/permissions";
import {
  decideProposal,
  diffLines,
  proposalQuery,
  similarQuery,
  type ProposalDecision,
  type ProposalDetail,
} from "@/lib/panel/source-review";

import { useAccess } from "./access";
import { DecisionDialog, type DecisionCopy } from "./decision-dialog";
import { ReviewChecklist } from "./news-review";
import { QueryState, StatusBadge } from "./panel-states";
import { useTeamName } from "./review-history";
import { ProposalForm } from "./source-proposal-form";

const decisions: Record<ProposalDecision, DecisionCopy & { done: string }> = {
  accepted: {
    title: "Aprobar",
    description:
      "Confirma que comparaste la propuesta con el original. Se crea la publicación, pero aún no se publica.",
    confirm: "Aprobar",
    done: "Aprobada. Falta publicarla.",
  },
  needs_changes: {
    title: "Pedir cambios",
    description: "Vuelve a quien la registró, con tu motivo.",
    confirm: "Pedir cambios",
    done: "Cambios pedidos",
  },
  rejected: {
    title: "Rechazar",
    description: "No se publicará. La captura original se conserva.",
    confirm: "Rechazar",
    destructive: true,
    done: "Rechazada",
  },
  archived: {
    title: "Archivar",
    description: "Sale de la bandeja sin publicarse. La captura original se conserva.",
    confirm: "Archivar",
    destructive: true,
    done: "Archivada",
  },
};

export function SourceReviewPage({ id }: { id: string }) {
  const detail = useQuery(proposalQuery(id));
  return (
    <div className="nc-page nc-panel-page">
      <Link to="/panel/revision" className="nc-panel-back">
        <ArrowLeft aria-hidden="true" />
        Volver a fuentes por revisar
      </Link>
      <QueryState query={detail}>{(row) => <Review row={row} />}</QueryState>
    </div>
  );
}

function Review({ row }: { row: ProposalDetail }) {
  const { roles, userId } = useAccess();
  const teamName = useTeamName();
  const [dirty, setDirty] = useState(false);
  const isOwn = row.created_by === userId;
  const open = row.status === "pending" || row.status === "needs_changes";
  const canEdit =
    open &&
    (hasRole(roles, "admin", "verifier", "editor") || (isOwn && hasRole(roles, "source_operator")));

  return (
    <>
      <PageTitle
        title={row.content.title || "Sin título"}
        description={`Capturada el ${formatDateTime(row.created_at)} por ${teamName(row.created_by)}.`}
        action={<StatusBadge {...proposalStatus[row.status]} />}
      />
      <div className="nc-panel-columns">
        <div>
          <Original row={row} />
          {row.previous && <Differences row={row} />}
          <ProposalForm
            // Una versión nueva de la fila reinicia el formulario con lo guardado.
            key={row.updated_at}
            row={row}
            readOnly={!canEdit}
            onDirty={setDirty}
          />
        </div>
        <div>
          {row.review_note && (
            <section className="nc-panel-card">
              <h2>Última decisión</h2>
              <p className="nc-panel-text">{row.review_note}</p>
              {row.reviewed_at && (
                <p className="nc-panel-help">
                  {teamName(row.reviewed_by)} · {formatDateTime(row.reviewed_at)}
                </p>
              )}
            </section>
          )}
          {row.publication_id && canOpen(roles, "publications") && (
            <PublishCard id={row.publication_id} />
          )}
          {row.status !== "accepted" && row.status !== "archived" && (
            <Decisions row={row} isOwn={isOwn} dirty={dirty} />
          )}
          <section className="nc-panel-card">
            <h2>Origen</h2>
            <dl className="nc-panel-facts">
              <div>
                <dt>Fuente</dt>
                <dd>{row.source?.name ?? "Sin fuente"}</dd>
              </div>
              {row.source && (
                <div>
                  <dt>Estado de la fuente</dt>
                  <dd>{sourceStatus[row.source.status].label}</dd>
                </div>
              )}
              <div>
                <dt>Confianza</dt>
                <dd>
                  {row.confidence === null
                    ? "Sin calcular: captura manual"
                    : `${Math.round(row.confidence * 100)} %`}
                </dd>
              </div>
            </dl>
          </section>
          <Similar row={row} />
        </div>
      </div>
    </>
  );
}

function Decisions({ row, isOwn, dirty }: { row: ProposalDetail; isOwn: boolean; dirty: boolean }) {
  const { roles } = useAccess();
  const queryClient = useQueryClient();
  const [decision, setDecision] = useState<ProposalDecision | null>(null);
  if (!hasRole(roles, "admin", "verifier")) {
    return (
      <section className="nc-panel-card nc-panel-actions">
        <h2>Decisión</h2>
        <p className="nc-panel-help">La toma una persona verificadora o un administrador.</p>
      </section>
    );
  }
  // Lo que impide aprobar, en palabras. La base lo vuelve a comprobar.
  const obstacle =
    isOwn && !hasRole(roles, "admin")
      ? "La registraste tú, así que debe aprobarla otra persona."
      : row.verified_on === null
        ? "Para aprobar, indica en la propuesta la fecha en que la verificaste y guarda."
        : null;
  return (
    <section className="nc-panel-card nc-panel-actions" aria-label="Decisión">
      <h2>Decisión</h2>
      {dirty && (
        <p className="nc-panel-help" role="status">
          Guarda o descarta los cambios antes de decidir.
        </p>
      )}
      {row.status === "pending" && (
        <>
          <Button
            type="button"
            disabled={dirty || obstacle !== null}
            aria-describedby={obstacle ? "nc-revision-obstaculo" : undefined}
            onClick={() => setDecision("accepted")}
          >
            Aprobar
          </Button>
          {obstacle && (
            <p id="nc-revision-obstaculo" className="nc-panel-help">
              {obstacle}
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={dirty}
            onClick={() => setDecision("needs_changes")}
          >
            Pedir cambios
          </Button>
          <Button
            type="button"
            variant="outline"
            className="nc-panel-reject"
            disabled={dirty}
            onClick={() => setDecision("rejected")}
          >
            Rechazar
          </Button>
        </>
      )}
      <Button
        type="button"
        variant="outline"
        className="nc-panel-reject"
        disabled={dirty}
        onClick={() => setDecision("archived")}
      >
        Archivar
      </Button>
      {decision && (
        <DecisionDialog
          copy={decisions[decision]}
          askReason={false}
          onClose={() => setDecision(null)}
          onConfirm={async (values) => {
            await decideProposal(row, decision, String(values.get("note") ?? ""));
            toast.success(decisions[decision].done);
            void queryClient.invalidateQueries({ queryKey: ["panel"] });
          }}
        >
          <NoteField decision={decision} self={decision === "accepted" && isOwn} />
        </DecisionDialog>
      )}
    </section>
  );
}

function NoteField({ decision, self }: { decision: ProposalDecision; self: boolean }) {
  const required = self || decision === "needs_changes" || decision === "rejected";
  return (
    <label className="nc-form-field">
      <span>
        {self ? "Por qué apruebas algo que registraste tú" : "Motivo"}{" "}
        {required ? <b>*</b> : <small>OPCIONAL</small>}
      </span>
      <Textarea
        name="note"
        required={required}
        minLength={self ? 10 : required ? 5 : undefined}
        maxLength={1000}
        rows={3}
      />
      <small>
        {self
          ? "La auditoría marcará esta aprobación como propia."
          : "Lo verá el equipo. No incluyas datos personales."}
      </small>
    </label>
  );
}

function Original({ row }: { row: ProposalDetail }) {
  const { capture, evidence } = row;
  if (!capture) return null;
  return (
    <section className="nc-panel-card">
      <h2>Original capturado</h2>
      <p className="nc-panel-help">No se puede cambiar. Es interno: no se muestra en la web.</p>
      <p className="nc-panel-text">{capture.original_text}</p>
      <dl className="nc-panel-facts">
        <div>
          <dt>Enlace original</dt>
          <dd>
            <ExternalLink url={capture.requested_url} />
          </dd>
        </div>
        <div>
          <dt>Título al capturar</dt>
          <dd>{capture.extracted_title}</dd>
        </div>
        <div>
          <dt>Resumen al capturar</dt>
          <dd>{capture.extracted_excerpt}</dd>
        </div>
        <div>
          <dt>Publicado por la fuente</dt>
          <dd>{capture.occurred_at ? formatDateTime(capture.occurred_at) : "Sin indicar"}</dd>
        </div>
        <div>
          <dt>Revisión</dt>
          <dd>{capture.revision}</dd>
        </div>
      </dl>
      {(evidence.links.length > 0 || evidence.notes) && (
        <>
          <h3>Evidencia</h3>
          {evidence.notes && <p className="nc-panel-text">{evidence.notes}</p>}
          {evidence.links.length > 0 && (
            <>
              <ul className="nc-panel-evidence">
                {evidence.links.map((link) => (
                  <li key={link}>
                    <ExternalLink url={link} />
                  </li>
                ))}
              </ul>
              <p className="nc-panel-help">
                Una imagen no es verdadera solo porque la publique una fuente oficial: compruébala.
              </p>
            </>
          )}
        </>
      )}
    </section>
  );
}

function ExternalLink({ url }: { url: string }) {
  return (
    <a href={url} target="_blank" rel="noreferrer noopener" className="nc-panel-link">
      <span>
        {url}
        <span className="sr-only"> (se abre en otra pestaña)</span>
      </span>
    </a>
  );
}

function Differences({ row }: { row: ProposalDetail }) {
  const { removed, added } = diffLines(
    row.previous?.original_text ?? "",
    row.capture?.original_text ?? "",
  );
  return (
    <section className="nc-panel-card">
      <h2>Qué cambió desde la revisión {row.previous?.revision}</h2>
      {added.length === 0 && removed.length === 0 && (
        <p className="nc-panel-help">Solo cambió el orden o los espacios.</p>
      )}
      <Lines title="Ya no dice" tone="removed" lines={removed} />
      <Lines title="Ahora dice" tone="added" lines={added} />
    </section>
  );
}

function Lines({ title, tone, lines }: { title: string; tone: string; lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <>
      <h3>{title}</h3>
      <ul className={`nc-panel-diff is-${tone}`}>
        {lines.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
    </>
  );
}

function Similar({ row }: { row: ProposalDetail }) {
  const similar = useQuery(similarQuery(row.id, row.content.title, row.publication_id));
  if (!similar.data?.length) return null;
  return (
    <section className="nc-panel-card">
      <h2>Títulos parecidos</h2>
      <p className="nc-panel-help">Comprueba que no sea lo mismo antes de aprobar.</p>
      <ul className="nc-panel-evidence">
        {similar.data.map((item) => (
          <li key={item.id}>
            {item.type === "publication" ? (
              <Link
                to="/panel/publicaciones/$id"
                params={{ id: item.id }}
                className="nc-panel-link"
              >
                Publicación: {item.title}
              </Link>
            ) : (
              <Link to="/panel/revision/$id" params={{ id: item.id }} className="nc-panel-link">
                Por revisar: {item.title}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function PublishCard({ id }: { id: string }) {
  const { roles } = useAccess();
  const queryClient = useQueryClient();
  const publication = useQuery(contentDetailQuery("publications", id));
  const [asking, setAsking] = useState(false);
  return (
    <section className="nc-panel-card nc-panel-actions" aria-label="Publicación">
      <h2>Publicación</h2>
      <QueryState query={publication} rows={1}>
        {(row) => (
          <>
            <span className="nc-panel-badges">
              <StatusBadge {...editorialStatus[row.status]} />
            </span>
            {row.status === "approved" && hasRole(roles, "admin", "verifier") && (
              <Button type="button" onClick={() => setAsking(true)}>
                Publicar
              </Button>
            )}
            <Link to="/panel/publicaciones/$id" params={{ id }} className="nc-panel-link">
              Abrir la publicación
            </Link>
            {asking && (
              <DecisionDialog
                copy={{
                  title: "Publicar",
                  description: "Aparecerá en la web pública y cualquier persona podrá leerla.",
                  confirm: "Publicar",
                }}
                askReason={false}
                onClose={() => setAsking(false)}
                onConfirm={async (values) => {
                  await changeStatus("publications", row, "published", {
                    review_checks: values.getAll("review_checks"),
                  });
                  toast.success("Publicada");
                  void queryClient.invalidateQueries({ queryKey: ["panel"] });
                }}
              >
                <ReviewChecklist row={row} />
              </DecisionDialog>
            )}
          </>
        )}
      </QueryState>
    </section>
  );
}
