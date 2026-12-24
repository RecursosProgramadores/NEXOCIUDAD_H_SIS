// Seguimiento de una alerta.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { storedAlertStates, type StoredAlertState } from "@/lib/alerts";
import { saveContent, type ContentDetail } from "@/lib/panel/content";
import { errorMessage } from "@/lib/panel/errors";
import { formatDateTime, fromLimaInput, toLimaInput } from "@/lib/panel/format";
import { canEditContent } from "@/lib/panel/permissions";
import { useAccess } from "../access";
import { ErrorText } from "../panel-states";

/** Renovar, resolver, cancelar o reactivar una alerta sin abrir el formulario. */
export function AlertControls({ row, dirty }: { row: ContentDetail; dirty: boolean }) {
  const { roles } = useAccess();
  const queryClient = useQueryClient();
  const change = useMutation({
    mutationFn: (values: Record<string, unknown>) => saveContent("alerts", row, values),
    onSuccess: () => toast.success("Alerta actualizada"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["panel"] }),
  });
  const checkedAt = row["checked_at"] as string | null;
  const state = (row["alert_state"] ?? "active") as StoredAlertState;
  const untilClosed = row["close_condition"] !== null;
  const ends = row["expires_at"] as string | null;
  const off = dirty || change.isPending || !canEditContent(roles, row.status);
  // La base guarda su propia hora, no la de este equipo.
  const review = () => new Date().toISOString();
  return (
    <section className="nc-panel-card nc-panel-actions" aria-labelledby="seguimiento-alerta">
      <h2 id="seguimiento-alerta">Seguimiento: {storedAlertStates[state].toLowerCase()}</h2>
      <p className="nc-panel-help">
        {checkedAt
          ? `Fuente revisada: ${formatDateTime(checkedAt)}.`
          : "Nadie ha revisado la fuente. Hace falta para aprobarla."}{" "}
        {ends &&
          (state === "active"
            ? `Sale de la web: ${formatDateTime(ends)}.`
            : `Visible como cerrada hasta: ${formatDateTime(ends)}.`)}
      </p>
      {state === "active" && (
        <Button
          type="button"
          variant="outline"
          disabled={off}
          onClick={() => change.mutate({ checked_at: review() })}
        >
          {untilClosed ? "Sigue vigente: renovar 72 horas" : "Acabo de revisar la fuente"}
        </Button>
      )}
      {!untilClosed && (
        <form
          className="nc-panel-form"
          aria-label="Vigencia de la alerta"
          onSubmit={(event) => {
            event.preventDefault();
            const until = String(new FormData(event.currentTarget).get("expires_at") ?? "");
            change.mutate({
              expires_at: fromLimaInput(until),
              alert_state: "active",
              checked_at: review(),
            });
          }}
        >
          <fieldset disabled={off}>
            <label className="nc-form-field">
              <span>Nueva fecha de fin</span>
              <input
                name="expires_at"
                type="datetime-local"
                required
                defaultValue={state === "active" && ends ? toLimaInput(ends) : ""}
              />
            </label>
            <Button type="submit" variant="outline">
              {state === "active" ? "Cambiar la fecha de fin" : "Reactivar"}
            </Button>
          </fieldset>
        </form>
      )}
      {untilClosed && state !== "active" && (
        <Button
          type="button"
          variant="outline"
          disabled={off}
          onClick={() => change.mutate({ alert_state: "active", checked_at: review() })}
        >
          Reactivar
        </Button>
      )}
      {state === "active" && (
        <>
          <Button
            type="button"
            variant="ghost"
            disabled={off}
            onClick={() => change.mutate({ alert_state: "resolved", checked_at: review() })}
          >
            Marcar como resuelta
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={off}
            onClick={() => change.mutate({ alert_state: "cancelled", checked_at: review() })}
          >
            Cancelar la alerta
          </Button>
        </>
      )}
      {change.error && <ErrorText>{errorMessage(change.error)}</ErrorText>}
    </section>
  );
}
