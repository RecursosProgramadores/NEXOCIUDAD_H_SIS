// Del formulario a las columnas de la base, y al revés.
import { fromLimaInput, toLimaInput } from "../format";
import { readRoute } from "./checks";
import { contentTypes } from "./registry";
import type { ContentField, ContentType } from "./types";

/** Valor inicial de un campo del formulario a partir de la fila. */
export function fieldValue(field: ContentField, row: Record<string, unknown> | undefined): string {
  const value = row?.[field.name];
  if (value === null || value === undefined) return "";
  if (field.kind === "topics") return Array.isArray(value) ? value.join(",") : "";
  if (field.kind === "lines") return Array.isArray(value) ? value.join("\n") : "";
  if (field.kind === "route") {
    return Array.isArray(value)
      ? value.map((point) => (point as number[]).join(", ")).join("\n")
      : "";
  }
  if (field.kind === "datetime") return toLimaInput(String(value));
  // Una columna con hora en un campo de fecha: el día que era en Perú.
  if (field.kind === "date" && String(value).includes("T"))
    return toLimaInput(String(value)).slice(0, 10);
  return String(value);
}

/** Convierte el formulario en columnas: lo vacío pasa a null y las horas de Perú a UTC. */
export function readContentForm(type: ContentType, form: FormData): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const field of contentTypes[type].fields as readonly ContentField[]) {
    // Un campo que no se mostró no se toca.
    if (field.afterPublishing && !form.has(field.name)) continue;
    const raw = String(form.get(field.name) ?? "").trim();
    if (field.kind === "check") values[field.name] = form.has(field.name);
    else if (field.kind === "topics") values[field.name] = form.getAll(field.name).map(String);
    else if (field.kind === "lines") {
      values[field.name] = raw
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
    } else if (field.kind === "route") values[field.name] = readRoute(raw);
    else if (field.kind === "datetime") values[field.name] = raw ? fromLimaInput(raw) : null;
    else if (field.kind === "number") values[field.name] = raw ? Number(raw) : null;
    // body y description no admiten null en la base.
    else values[field.name] = raw || (field.kind === "area" && !field.nullable ? "" : null);
  }
  return values;
}
