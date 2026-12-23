// El formulario de cualquier contenido, a partir de sus campos.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { Fragment, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  contentTypes,
  createContent,
  fieldValue,
  readContentForm,
  saveContent,
  withDetails,
  type ContentDetail,
  type ContentField,
  type ContentType,
} from "@/lib/panel/content";
import { errorMessage } from "@/lib/panel/errors";
import { useAccess } from "../access";
import { ErrorText, Loading, QueryState } from "../panel-states";
import { Field } from "./field";
import { useFormChoices } from "./form-choices";

/** Junta los campos por sección, en su orden. */
function toGroups(fields: readonly ContentField[]) {
  const groups: ContentField[][] = [];
  for (const field of fields) {
    if (field.section || !groups.length) groups.push([]);
    groups.at(-1)!.push(field);
  }
  return groups;
}

export function ContentForm({
  type,
  row,
  defaults,
  readOnly = false,
  onDirty,
  onCreated,
}: {
  type: ContentType;
  row?: ContentDetail;
  defaults?: Record<string, unknown>;
  readOnly?: boolean;
  onDirty?: (dirty: boolean) => void;
  onCreated: (id: string) => void;
}) {
  const { userId } = useAccess();
  const queryClient = useQueryClient();
  const { choices, failed } = useFormChoices(type, row);
  const save = useMutation({
    mutationFn: async (form: Record<string, unknown>) => {
      const values = withDetails(type, form, row);
      if (row) {
        await saveContent(type, row, values);
        return undefined;
      }
      return createContent(type, userId, values);
    },
    onSuccess: async (createdId) => {
      toast.success(createdId ? "Borrador creado" : "Cambios guardados");
      onDirty?.(false);
      await queryClient.invalidateQueries({ queryKey: ["panel"] });
      if (createdId) onCreated(createdId);
    },
  });

  if (!choices) return failed ? <QueryState query={failed}>{() => null}</QueryState> : <Loading />;

  const isPublic = row?.status === "published" || row?.status === "needs_update";
  const fields = (contentTypes[type].fields as readonly ContentField[]).filter(
    (field) => !field.afterPublishing || isPublic,
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = readContentForm(type, new FormData(event.currentTarget));
    // Sin categoría, la ficha saldría del catálogo turístico.
    if (type === "tourism" && (values["topics"] as string[]).length === 0) {
      toast.error("Elige al menos una categoría.");
      return;
    }
    save.mutate(values);
  }

  return (
    <form
      className="nc-panel-card nc-panel-form"
      onSubmit={submit}
      onChange={() => onDirty?.(true)}
      onReset={() => onDirty?.(false)}
      // Un campo inválido dentro de un grupo plegado no se podría corregir.
      onInvalidCapture={(event) =>
        (event.target as HTMLElement).closest("details")?.setAttribute("open", "")
      }
    >
      <fieldset disabled={readOnly || save.isPending}>
        <legend className="sr-only">Datos</legend>
        {toGroups(fields).map((group) => {
          const inputs = group.map((field) => (
            <Field
              key={field.name}
              field={field}
              value={fieldValue(field, row ?? defaults)}
              options={choices[field.kind] ?? Object.entries(field.options ?? {})}
              onDirty={() => onDirty?.(true)}
            />
          ));
          const [first] = group;
          if (first?.collapsed)
            return (
              <details key={first.name} className="nc-panel-form-more">
                <summary>{first.section}</summary>
                <div>{inputs}</div>
              </details>
            );
          return (
            <Fragment key={first?.name}>
              {first?.section && <h2 className="nc-panel-form-section">{first.section}</h2>}
              {inputs}
            </Fragment>
          );
        })}
      </fieldset>
      {save.error && <ErrorText>{errorMessage(save.error)}</ErrorText>}
      {readOnly ? (
        <p className="nc-panel-help">
          Solo lectura: tu rol no puede editarlo en este estado. Si está aprobado, cancelado o
          archivado, hay que devolverlo antes a borrador.
        </p>
      ) : (
        <div className="nc-panel-form-actions">
          <Button type="submit" disabled={save.isPending}>
            <Save />
            {save.isPending ? "Guardando…" : row ? "Guardar cambios" : "Crear borrador"}
          </Button>
          {row && (
            <Button type="reset" variant="ghost">
              Descartar cambios
            </Button>
          )}
        </div>
      )}
    </form>
  );
}
