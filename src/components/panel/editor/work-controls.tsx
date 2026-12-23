// Seguimiento de una obra.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { limaToday } from "@/lib/lima-time";
import { checkProgress, saveContent, type ContentDetail } from "@/lib/panel/content";
import { errorMessage } from "@/lib/panel/errors";
import { formatDateTime } from "@/lib/panel/format";
import { canEditContent } from "@/lib/panel/permissions";
import { STALE_DAYS, workStates } from "@/lib/works";
import { useAccess } from "../access";
import { ErrorText } from "../panel-states";

/**
 * Lo que cambia mientras avanza la obra, sin abrir el formulario. El avance se guarda junto con el
 * enlace que lo respalda, y guardar cuenta como haber revisado la fuente.
 */
export function WorkControls({ row, dirty }: { row: ContentDetail; dirty: boolean }) {
  const { roles } = useAccess();
  const queryClient = useQueryClient();
  const today = limaToday();
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      const text = (name: string) => String(form.get(name) ?? "").trim() || null;
      const progress = text("progress");
      const values = {
        work_state: text("work_state"),
        progress: progress === null ? null : Number(progress),
        progress_on: text("progress_on"),
        source_url: text("source_url"),
        checked_at: new Date().toISOString(),
      };
      checkProgress(values.progress, values.progress_on, today);
      await saveContent("works", row, values);
    },
    onSuccess: () => toast.success("Seguimiento guardado"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["panel"] }),
  });
  const checkedAt = row["checked_at"] as string | null;
  const off = dirty || save.isPending || !canEditContent(roles, row.status);
  const value = (name: string) => String(row[name] ?? "");
  return (
    <section className="nc-panel-card nc-panel-actions" aria-labelledby="seguimiento-obra">
      <h2 id="seguimiento-obra">Seguimiento</h2>
      <p className="nc-panel-help">
        {checkedAt
          ? `Fuente revisada: ${formatDateTime(checkedAt)}. Pasados ${STALE_DAYS} días, la web dirá «Sin información actualizada».`
          : "Nadie ha revisado la fuente. Hace falta para aprobarla."}
      </p>
      <form
        className="nc-panel-form"
        aria-label="Seguimiento de la obra"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(new FormData(event.currentTarget));
        }}
      >
        <fieldset disabled={off}>
          <label className="nc-form-field">
            <span>Estado actual</span>
            <select name="work_state" defaultValue={value("work_state")}>
              <option value="">Pendiente de verificación oficial</option>
              {Object.entries(workStates).map(([state, label]) => (
                <option key={state} value={state}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="nc-form-field">
            <span>Avance publicado (%)</span>
            <input
              name="progress"
              type="number"
              min={0}
              max={100}
              step="any"
              defaultValue={value("progress")}
            />
          </label>
          <label className="nc-form-field">
            <span>Fecha de ese avance</span>
            <input name="progress_on" type="date" max={today} defaultValue={value("progress_on")} />
          </label>
          <label className="nc-form-field">
            <span>
              Enlace que lo respalda <b>*</b>
            </span>
            <input name="source_url" type="url" required defaultValue={value("source_url")} />
          </label>
          <Button type="submit" variant="outline">
            Guardar: acabo de revisar la fuente
          </Button>
        </fieldset>
      </form>
      {save.error && <ErrorText>{errorMessage(save.error)}</ErrorText>}
    </section>
  );
}
