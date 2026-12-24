// Una ficha ya creada: formulario, siguiente paso, control y lo que la acompaña.
import { useQueryClient } from "@tanstack/react-query";
import { CalendarPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { PageTitle } from "@/components/nexociudad/shared";
import { Button } from "@/components/ui/button";
import {
  changeStatus,
  contentTypes,
  type ContentDetail,
  type ContentType,
} from "@/lib/panel/content";
import { editorialStatus } from "@/lib/panel/format";
import { canEditContent, hasRole, type EditorialStatus } from "@/lib/panel/permissions";
import { useAccess } from "../access";
import { DecisionDialog } from "../decision-dialog";
import { DuplicateWarning, Revisions } from "../news-review";
import { StatusBadge, TestBadge } from "../panel-states";
import { AlertControls } from "./alert-controls";
import { ContentForm } from "./content-form";
import { ControlCard } from "./control-card";
import { CopyEventDialog } from "./copy-event-dialog";
import { DecisionFields } from "./decision-fields";
import { PowerControls } from "./power-controls";
import { PublicLink } from "./public-link";
import { RecordExtras } from "./record-extras";
import { copyFor, isPublication, nextStatuses, withReviewNote } from "./transitions";
import { WorkControls } from "./work-controls";

export function ContentEditor({
  type,
  row,
  onCreated,
}: {
  type: ContentType;
  row: ContentDetail;
  onCreated: (id: string) => void;
}) {
  const { roles, userId } = useAccess();
  const queryClient = useQueryClient();
  const [next, setNext] = useState<EditorialStatus | null>(null);
  const [dirty, setDirty] = useState(false);
  const isAuthor = row.created_by === userId;
  const options = nextStatuses(type, row.status, roles, isAuthor);
  const [copying, setCopying] = useState(false);
  const verifies = hasRole(roles, "admin", "verifier");
  const asksNote = verifies && row.status === "in_review" && withReviewNote.includes(type);
  const reviewNote = row["review_note"] ? String(row["review_note"]) : "";
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["panel"] });

  return (
    <>
      <PageTitle
        title={String(row[contentTypes[type].titleColumn])}
        action={
          <span className="nc-panel-badges">
            {row.is_demo && <TestBadge />}
            <StatusBadge {...editorialStatus[row.status]} />
          </span>
        }
      />
      <div className="nc-panel-columns">
        <ContentForm
          // Una versión nueva de la fila reinicia el formulario con lo guardado.
          key={row.updated_at}
          type={type}
          row={row}
          readOnly={!canEditContent(roles, row.status)}
          onDirty={setDirty}
          onCreated={onCreated}
        />
        <div>
          <section className="nc-panel-card nc-panel-actions" aria-label="Circuito editorial">
            <h2>Siguiente paso</h2>
            {reviewNote && (
              <p className="nc-panel-review-note">
                <strong>{row.status === "archived" ? "Motivo:" : "Cambios pedidos:"}</strong>{" "}
                {reviewNote}
              </p>
            )}
            {dirty && (
              <p className="nc-panel-help" role="status">
                Guarda o descarta los cambios antes de cambiar el estado.
              </p>
            )}
            {options.map((status, index) => (
              <Button
                key={status}
                type="button"
                variant={index === 0 && status !== "archived" ? "default" : "outline"}
                className={status === "archived" ? "nc-panel-reject" : ""}
                disabled={dirty}
                onClick={() => setNext(status)}
              >
                {copyFor(type, row.status, status, asksNote).button}
              </Button>
            ))}
            {options.length === 0 && (
              <p className="nc-panel-help">
                Tu rol no puede cambiar el estado de este contenido ahora.
              </p>
            )}
            <PublicLink type={type} row={row} />
            {type === "events" && hasRole(roles, "admin", "editor") && (
              <Button type="button" variant="outline" onClick={() => setCopying(true)}>
                <CalendarPlus />
                Añadir otra fecha
              </Button>
            )}
            {row.status === "in_review" && isAuthor && verifies && !roles.includes("admin") && (
              <p className="nc-panel-help">
                Lo escribiste tú, así que debe aprobarlo otra persona.
              </p>
            )}
          </section>
          {type === "power" && <PowerControls row={row} dirty={dirty} />}
          {type === "works" && <WorkControls key={row.updated_at} row={row} dirty={dirty} />}
          {type === "alerts" && <AlertControls key={row.updated_at} row={row} dirty={dirty} />}
          <ControlCard type={type} row={row} dirty={dirty} />
          {isPublication(type) && row.status !== "archived" && <DuplicateWarning row={row} />}
          {isPublication(type) && hasRole(roles, "admin", "editor", "verifier") && (
            <Revisions id={row.id} />
          )}
        </div>
      </div>
      <RecordExtras type={type} row={row} />
      {next && (
        <DecisionDialog
          copy={copyFor(type, row.status, next, asksNote)}
          askReason={false}
          onClose={() => setNext(null)}
          onConfirm={async (values) => {
            const extra: Record<string, unknown> = {};
            for (const name of ["change_note", "review_note", "update_note"]) {
              if (values.has(name)) extra[name] = String(values.get(name)).trim();
            }
            if (values.has("review_checks"))
              extra["review_checks"] = values.getAll("review_checks");
            await changeStatus(type, row, next, extra);
            toast.success(`Ahora está en: ${editorialStatus[next].label}`);
            void refresh();
          }}
        >
          <DecisionFields type={type} row={row} next={next} asksNote={asksNote} />
        </DecisionDialog>
      )}
      {copying && (
        <CopyEventDialog row={row} onClose={() => setCopying(false)} onCreated={onCreated} />
      )}
    </>
  );
}
