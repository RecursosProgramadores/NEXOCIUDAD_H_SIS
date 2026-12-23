// Cómo llega una obra desde la base y cómo se convierte en lo que muestra la web.
import { z } from "zod";

import { amountKinds, workStates } from "./rules";
import type { WorkInfo, WorkState } from "./types";

const text = z.string().nullish().default(null);

/** Columnas de `publications` que solo usa una obra. */
export const workFields = {
  work_type: text,
  work_state: z
    .enum(Object.keys(workStates) as [WorkState, ...WorkState[]])
    .nullish()
    .default(null),
  investment_code: text,
  executing_unit: text,
  work_site: text,
  due_on: text,
  amount: z.number().nullish().default(null),
  amount_kind: text,
  contractor: text,
  progress: z.number().nullish().default(null),
  progress_on: text,
  beneficiaries: text,
};
/** Las mismas, tal como se piden a la base. */
export const workColumns = Object.keys(workFields).join(",");

/** Una publicación con sus columnas de obra y las que comparte con otros avisos. */
type WorkRow = z.output<z.ZodObject<typeof workFields>> & {
  institution: string | null;
  affected_area: string | null;
  occurred_at: string | null;
  checked_at: string | null;
  documents: string[] | null;
};

/** «Acta | https://…» → título y enlace. Lo que no cumple el formato no se muestra. */
export const readDocuments = (lines: string[] | null) =>
  (lines ?? []).flatMap((line) => {
    const [title, url] = line.split(" | ");
    return title && url && /^https?:\/\//.test(url) ? [{ title, url }] : [];
  });

/** Vacío si la publicación no es una obra. */
export function toWork(row: WorkRow): WorkInfo | undefined {
  if (!row.work_type) return undefined;
  return {
    type: row.work_type,
    state: row.work_state,
    code: row.investment_code,
    institution: row.institution,
    unit: row.executing_unit,
    site: row.work_site,
    area: row.affected_area,
    startsAt: row.occurred_at,
    dueOn: row.due_on,
    amount:
      row.amount === null
        ? null
        : { value: row.amount, label: amountKinds[row.amount_kind ?? ""] ?? "Monto" },
    contractor: row.contractor,
    progress:
      row.progress === null || row.progress_on === null
        ? null
        : { value: row.progress, on: row.progress_on },
    beneficiaries: row.beneficiaries,
    documents: readDocuments(row.documents),
    checkedAt: row.checked_at,
  };
}
