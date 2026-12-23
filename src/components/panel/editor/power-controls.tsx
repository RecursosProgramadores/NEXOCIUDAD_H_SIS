// Seguimiento de un corte de luz.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { saveContent, type ContentDetail } from "@/lib/panel/content";
import { errorMessage } from "@/lib/panel/errors";
import { formatDateTime } from "@/lib/panel/format";
import { canEditContent } from "@/lib/panel/permissions";
import { storedStates } from "@/lib/power";
import { useAccess } from "../access";
import { ErrorText } from "../panel-states";

/** Lo que cambia mientras dura un corte, sin abrir el formulario. */
export function PowerControls({ row, dirty }: { row: ContentDetail; dirty: boolean }) {
  const { roles } = useAccess();
  const queryClient = useQueryClient();
  const change = useMutation({
    mutationFn: (values: Record<string, unknown>) => saveContent("power", row, values),
    onSuccess: () => toast.success("Aviso actualizado"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["panel"] }),
  });
  const state = row["power_state"] as string | null;
  const checkedAt = row["checked_at"] as string | null;
  const off = dirty || change.isPending || !canEditContent(roles, row.status);
  return (
    <section className="nc-panel-card nc-panel-actions" aria-labelledby="estado-electrico">
      <h2 id="estado-electrico">Seguimiento</h2>
      <p className="nc-panel-help">
        {checkedAt
          ? `Fuente revisada: ${formatDateTime(checkedAt)}`
          : "Nadie ha marcado la revisión de la fuente. Hace falta para aprobarlo."}
      </p>
      <Button
        type="button"
        variant="outline"
        disabled={off}
        // La base guarda su propia hora, no la de este equipo.
        onClick={() => change.mutate({ checked_at: new Date().toISOString() })}
      >
        Acabo de revisar la fuente
      </Button>
      {state &&
        Object.entries(storedStates)
          .filter(([value]) => value !== state)
          .map(([value, label]) => (
            <Button
              key={value}
              type="button"
              variant="ghost"
              disabled={off}
              onClick={() => change.mutate({ power_state: value })}
            >
              Marcar: {label.toLowerCase()}
            </Button>
          ))}
      {change.error && <ErrorText>{errorMessage(change.error)}</ErrorText>}
    </section>
  );
}
