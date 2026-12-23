// Notas y comprobaciones que acompañan a un cambio de estado.
import { Textarea } from "@/components/ui/textarea";
import type { ContentDetail, ContentType } from "@/lib/panel/content";
import type { EditorialStatus } from "@/lib/panel/permissions";
import { ReviewChecklist } from "../news-review";
import { isPublication } from "./transitions";

/** Lo que cada decisión pide antes de confirmarse. */
export function DecisionFields({
  type,
  row,
  next,
  asksNote,
}: {
  type: ContentType;
  row: ContentDetail;
  next: EditorialStatus;
  asksNote: boolean;
}) {
  return (
    <>
      {isPublication(type) && next === "published" && <ReviewChecklist row={row} />}
      {isPublication(type) && next === "needs_update" && (
        <NoteField name="update_note" label="Qué se está actualizando" max={400} />
      )}
      {asksNote && (next === "draft" || next === "archived") && (
        <NoteField
          name="review_note"
          label={next === "draft" ? "Qué hay que cambiar" : "Por qué se rechaza"}
          max={600}
          help="Nota interna. No incluyas datos personales."
        />
      )}
      {next === "cancelled" && (
        <label className="nc-form-field">
          <span>
            Motivo público de la cancelación <b>*</b>
          </span>
          <Textarea
            name="change_note"
            required
            minLength={5}
            maxLength={400}
            rows={2}
            defaultValue={String(row["change_note"] ?? "")}
          />
        </label>
      )}
    </>
  );
}

function NoteField({
  name,
  label,
  max,
  help,
}: {
  name: string;
  label: string;
  max: number;
  help?: string;
}) {
  return (
    <label className="nc-form-field">
      <span>
        {label} <b>*</b>
      </span>
      <Textarea name={name} required minLength={5} maxLength={max} rows={3} />
      {help && <small>{help}</small>}
    </label>
  );
}
