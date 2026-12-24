import type { FormEvent, ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage, PanelError } from "@/lib/panel/errors";
import { toLimaInput } from "@/lib/panel/format";
import { catalogsQuery } from "@/lib/panel/reports";
import {
  locationProblem,
  readProposalForm,
  saveProposal,
  type ProposalDetail,
} from "@/lib/panel/source-review";

import { ErrorText, QueryState } from "./panel-states";

/** Edita lo que se publicaría. El original capturado no pasa por aquí. */
export function ProposalForm({
  row,
  readOnly,
  onDirty,
}: {
  row: ProposalDetail;
  readOnly: boolean;
  onDirty: (dirty: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const catalogs = useQuery(catalogsQuery);
  const { content } = row;
  const returned = row.status === "needs_changes";
  const save = useMutation({
    mutationFn: async ({ form, resubmit }: { form: FormData; resubmit: boolean }) => {
      const values = readProposalForm(form);
      const problem = locationProblem(values);
      if (problem) throw new PanelError("validation", problem);
      await saveProposal(row, values, String(form.get("verified_on") ?? "") || null, resubmit);
      return resubmit;
    },
    onSuccess: async (resubmitted) => {
      toast.success(resubmitted ? "Reenviada a revisión" : "Propuesta guardada");
      onDirty(false);
      await queryClient.invalidateQueries({ queryKey: ["panel"] });
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const button = (event.nativeEvent as SubmitEvent).submitter;
    save.mutate({
      form: new FormData(event.currentTarget),
      resubmit: button?.getAttribute("value") === "resubmit",
    });
  }

  return (
    <QueryState query={catalogs}>
      {({ categories, districts }) => (
        <form
          className="nc-panel-card nc-panel-form"
          onSubmit={submit}
          onChange={() => onDirty(true)}
          onReset={() => onDirty(false)}
        >
          <fieldset disabled={readOnly || save.isPending}>
            <legend className="sr-only">Propuesta de publicación</legend>
            <h2>Propuesta</h2>
            <p className="nc-panel-help">
              Lo que se leería en la web. Editarla no toca el original.
            </p>
            <Field label="Título" required>
              <input
                name="title"
                required
                minLength={5}
                maxLength={160}
                defaultValue={content.title}
              />
            </Field>
            <Field label="Resumen" required>
              <Textarea
                name="summary"
                required
                minLength={10}
                maxLength={400}
                rows={3}
                defaultValue={content.summary}
              />
            </Field>
            <Field label="Texto" help="Con palabras propias. No pegues aquí el texto de la fuente.">
              <Textarea name="body" maxLength={50_000} rows={6} defaultValue={content.body ?? ""} />
            </Field>
            <Field label="Categoría" required>
              <select name="category" required defaultValue={content.category ?? ""}>
                <option value="" disabled>
                  Elige una opción
                </option>
                {categories.map((item) => (
                  <option key={item.id} value={item.slug}>
                    {item.short_title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Distrito">
              <select name="district" defaultValue={content.district ?? ""}>
                <option value="">Toda la ciudad</option>
                {districts.map((item) => (
                  <option key={item.id} value={item.slug}>
                    {item.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Cuándo ocurrió" help="Hora de Perú.">
              <input
                name="occurred_at"
                type="datetime-local"
                defaultValue={content.occurred_at ? toLimaInput(content.occurred_at) : ""}
              />
            </Field>
            <Field
              label="Deja de mostrarse"
              help="Útil en avisos con fecha de fin, como un corte de agua."
            >
              <input
                name="expires_at"
                type="datetime-local"
                defaultValue={content.expires_at ? toLimaInput(content.expires_at) : ""}
              />
            </Field>
            <h2 className="nc-panel-form-section">Punto en el mapa</h2>
            <Field label="Latitud">
              <input
                name="latitude"
                type="number"
                min={-90}
                max={90}
                step="any"
                defaultValue={content.latitude ?? ""}
              />
            </Field>
            <Field label="Longitud">
              <input
                name="longitude"
                type="number"
                min={-180}
                max={180}
                step="any"
                defaultValue={content.longitude ?? ""}
              />
            </Field>
            <Field label="Fuente de la ubicación">
              <input
                name="location_source"
                minLength={3}
                maxLength={200}
                defaultValue={content.location_source ?? ""}
              />
            </Field>
            <Field label="Ubicación comprobada el" help="Sin esta fecha, no sale en el mapa.">
              <input
                name="location_verified_on"
                type="date"
                defaultValue={content.location_verified_on ?? ""}
              />
            </Field>
            <h2 className="nc-panel-form-section">Verificación</h2>
            <Field
              label="Contenido verificado el"
              help="Hace falta para aprobar. La verá el público."
            >
              <input name="verified_on" type="date" defaultValue={row.verified_on ?? ""} />
            </Field>
          </fieldset>
          {save.error && <ErrorText>{errorMessage(save.error)}</ErrorText>}
          {readOnly ? (
            <p className="nc-panel-help">Solo lectura: ya se decidió o tu rol no puede editarla.</p>
          ) : (
            <div className="nc-panel-form-actions">
              {returned && (
                <Button type="submit" value="resubmit" disabled={save.isPending}>
                  Guardar y reenviar
                </Button>
              )}
              <Button
                type="submit"
                variant={returned ? "outline" : "default"}
                disabled={save.isPending}
              >
                <Save />
                {save.isPending ? "Guardando…" : "Guardar cambios"}
              </Button>
              <Button type="reset" variant="ghost">
                Descartar cambios
              </Button>
            </div>
          )}
        </form>
      )}
    </QueryState>
  );
}

function Field({
  label,
  required = false,
  help,
  children,
}: {
  label: string;
  required?: boolean;
  help?: string;
  children: ReactNode;
}) {
  return (
    <label className="nc-form-field">
      <span>
        {label} {required && <b>*</b>}
      </span>
      {children}
      {help && <small>{help}</small>}
    </label>
  );
}
