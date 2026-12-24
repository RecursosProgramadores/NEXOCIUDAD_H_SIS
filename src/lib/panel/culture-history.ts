import { contentTypes } from "./content";
import { editorialStatus } from "./format";
import type { EditorialStatus } from "./permissions";

const labels = new Map<string, string>(
  contentTypes.groups.fields.map((field) => [field.name, field.label]),
);
for (const type of ["power", "works", "alerts"] as const)
  for (const { name, label } of contentTypes[type].fields)
    if (!labels.has(name)) labels.set(name, label);
labels.set("alert_state", "Estado de la alerta");
labels.set("checked_at", "Verificación de la fuente");
labels.set("verification", "Nivel de verificación");
labels.set("review_note", "Nota de revisión");

const statusLabel = (value: unknown) =>
  editorialStatus[value as EditorialStatus]?.label ?? String(value);

/** Una línea legible: «De Borrador a En revisión · Historia o contexto cultural». */
export function describeCultureChange(changes: unknown): string {
  const { columns, status } = (changes ?? {}) as {
    columns?: string[];
    status?: { from?: string | null; to?: string };
  };
  const parts = [];
  if (status?.from) parts.push(`De ${statusLabel(status.from)} a ${statusLabel(status.to)}`);
  // Las columnas de control (aprobó, publicó…) ya las cuenta el cambio de estado.
  parts.push(...(columns ?? []).flatMap((name) => labels.get(name) ?? []));
  return parts.join(" · ");
}
