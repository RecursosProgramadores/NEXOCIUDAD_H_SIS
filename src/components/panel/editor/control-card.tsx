// Verificación y autoría de una ficha.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { saveContent, type ContentDetail, type ContentType } from "@/lib/panel/content";
import { errorMessage } from "@/lib/panel/errors";
import { formatDateTime, verificationLevel } from "@/lib/panel/format";
import { canEditContent, hasRole } from "@/lib/panel/permissions";
import { useAccess } from "../access";
import { ErrorText } from "../panel-states";
import { useTeamName } from "../review-history";

/** Nivel de verificación, confirmación y quién intervino. */
export function ControlCard({
  type,
  row,
  dirty,
}: {
  type: ContentType;
  row: ContentDetail;
  dirty: boolean;
}) {
  const { roles } = useAccess();
  const queryClient = useQueryClient();
  const teamName = useTeamName();
  const verifies = hasRole(roles, "admin", "verifier");
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["panel"] });
  const verify = useMutation({
    mutationFn: (verification: string) => saveContent(type, row, { verification }),
    onSuccess: () => toast.success("Verificación actualizada"),
    onSettled: refresh,
  });
  const unconfirm = useMutation({
    mutationFn: () => saveContent(type, row, { confirmation: "pending_confirmation" }),
    onSuccess: () => toast.success("Queda pendiente de confirmación"),
    onSettled: refresh,
  });

  return (
    <section className="nc-panel-card">
      <h2>Control</h2>
      <label className="nc-form-field" hidden={type === "promotions"}>
        <span>Nivel de verificación</span>
        <select
          value={row.verification}
          disabled={!verifies || dirty || verify.isPending}
          onChange={(event) => verify.mutate(event.target.value)}
        >
          {Object.entries(verificationLevel).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {type === "groups" &&
        verifies &&
        canEditContent(roles, row.status) &&
        row["confirmation"] !== "pending_confirmation" && (
          <Button
            type="button"
            variant="outline"
            disabled={dirty || unconfirm.isPending}
            onClick={() => unconfirm.mutate()}
          >
            Marcar por confirmar
          </Button>
        )}
      {unconfirm.error && <ErrorText>{errorMessage(unconfirm.error)}</ErrorText>}
      {verify.error && <ErrorText>{errorMessage(verify.error)}</ErrorText>}
      <p className="nc-panel-help">
        Creado por {teamName(row.created_by)}
        {row.approved_by && ` · Aprobado por ${teamName(row.approved_by)}`}
        {row.published_at && ` · Publicado el ${formatDateTime(row.published_at)}`}
      </p>
    </section>
  );
}
