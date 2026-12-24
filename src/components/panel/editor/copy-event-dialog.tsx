// Repetir un evento en otra fecha.
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { copyEvent, type ContentDetail } from "@/lib/panel/content";
import { fromLimaInput } from "@/lib/panel/format";
import { useAccess } from "../access";
import { DecisionDialog } from "../decision-dialog";

/** La misma actividad en otra fecha: crea un borrador, no publica. */
export function CopyEventDialog({
  row,
  onClose,
  onCreated,
}: {
  row: ContentDetail;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const { userId } = useAccess();
  const queryClient = useQueryClient();
  return (
    <DecisionDialog
      copy={{
        title: "Añadir otra fecha",
        description:
          "Crea un borrador nuevo con los mismos datos y la fecha que elijas. Queda por confirmar y pasa por revisión.",
        confirm: "Crear borrador",
      }}
      askReason={false}
      onClose={onClose}
      onConfirm={async (values) => {
        const created = await copyEvent(
          row,
          userId,
          fromLimaInput(String(values.get("starts_at"))),
        );
        toast.success("Borrador creado con la nueva fecha");
        void queryClient.invalidateQueries({ queryKey: ["panel"] });
        onCreated(created);
      }}
    >
      <label className="nc-form-field">
        <span>
          Nueva fecha y hora de inicio <b>*</b>
        </span>
        <input name="starts_at" type="datetime-local" required />
        <small>Hora de Perú. Si tenía hora de fin, se mueve igual.</small>
      </label>
    </DecisionDialog>
  );
}
