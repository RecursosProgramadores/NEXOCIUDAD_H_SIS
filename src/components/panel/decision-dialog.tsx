import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/panel/errors";

import { ErrorText } from "./panel-states";

export type DecisionCopy = {
  title: string;
  description: string;
  confirm: string;
  destructive?: boolean;
};

/**
 * Confirmación de una decisión. Escape y «Cancelar» la cierran sin cambios. Si la operación
 * falla, el diálogo sigue abierto con lo escrito y el motivo del fallo.
 */
export function DecisionDialog({
  copy,
  askReason = true,
  askComment = false,
  children,
  onClose,
  onConfirm,
}: {
  copy: DecisionCopy;
  /** Falso cuando la base no guarda un motivo para esta operación. */
  askReason?: boolean;
  /** Notas internas además del motivo, donde la base las guarda. */
  askComment?: boolean;
  /** Campos propios de la decisión, antes del motivo. */
  children?: ReactNode;
  onClose: () => void;
  onConfirm: (values: FormData) => Promise<void>;
}) {
  const id = useId();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  // El diálogo se monta al abrirse, sin un botón enlazado: hay que recordar adónde volver.
  const [opener] = useState(() => document.activeElement);
  const decided = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      await onConfirm(values);
      decided.current = true;
      onClose();
    } catch (caught) {
      setError(errorMessage(caught));
      setPending(false);
    }
  }

  return (
    <AlertDialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <AlertDialogContent
        className="nc-panel-dialog"
        onOpenAutoFocus={(event) => {
          const field = (event.currentTarget as HTMLElement).querySelector<HTMLElement>(
            "input, select, textarea",
          );
          if (!field) return;
          event.preventDefault();
          field.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          // Tras decidir, ese botón suele desaparecer: el foco pasa al contenido. Si se abrió desde
          // una ficha, vuelve a ella.
          const stays =
            opener?.isConnected && (!decided.current || opener.closest("[role=dialog]"));
          const target = stays ? opener : document.getElementById("contenido");
          if (target instanceof HTMLElement) target.focus({ preventScroll: true });
        }}
      >
        <form onSubmit={submit}>
          <AlertDialogHeader>
            <AlertDialogTitle>{copy.title}</AlertDialogTitle>
            <AlertDialogDescription>{copy.description}</AlertDialogDescription>
          </AlertDialogHeader>
          {children}
          {askReason && (
            <>
              <label className="nc-form-field">
                <span>
                  Motivo de la decisión <b>*</b>
                </span>
                <Textarea
                  name="reason"
                  required
                  minLength={3}
                  maxLength={500}
                  rows={3}
                  aria-describedby={`${id}-motivo${error ? ` ${id}-error` : ""}`}
                />
                <small id={`${id}-motivo`}>
                  Queda en el historial del equipo. No incluyas datos personales.
                </small>
              </label>
              {askComment && (
                <label className="nc-form-field">
                  <span>
                    Comentario interno <small>OPCIONAL</small>
                  </span>
                  <Textarea name="comment" maxLength={1000} rows={2} />
                </label>
              )}
              <label className="nc-form-field">
                <span>
                  Evidencia <small>OPCIONAL</small>
                </span>
                <Textarea
                  name="evidence"
                  maxLength={1000}
                  rows={2}
                  placeholder="Ej. comunicado, enlace o llamada con la que se verificó"
                />
              </label>
            </>
          )}
          {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
          <AlertDialogFooter>
            <AlertDialogCancel type="button" disabled={pending}>
              Cancelar
            </AlertDialogCancel>
            <Button
              type="submit"
              disabled={pending}
              className={copy.destructive ? "nc-panel-danger" : ""}
            >
              {pending ? "Guardando…" : copy.confirm}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function decisionFrom(values: FormData) {
  return {
    reason: String(values.get("reason")),
    comment: String(values.get("comment") ?? ""),
    evidence: String(values.get("evidence") ?? ""),
  };
}

export function HoursField({ defaultValue = 24 }: { defaultValue?: number }) {
  return (
    <label className="nc-form-field">
      <span>
        Vigencia en horas <b>*</b>
      </span>
      <input
        name="hours"
        type="number"
        inputMode="numeric"
        required
        min={1}
        max={168}
        defaultValue={defaultValue}
      />
      <small>Entre 1 y 168 horas. Por defecto, 24.</small>
    </label>
  );
}
