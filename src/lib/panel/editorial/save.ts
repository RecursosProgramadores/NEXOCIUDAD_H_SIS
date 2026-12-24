// Crear, guardar y cambiar de estado. La base comprueba el rol y anota la auditoría.
import type { Database } from "../database.types";
import { PanelError, toPanelError, unwrap } from "../errors";
import type { EditorialStatus } from "../permissions";
import { table, type ContentDetail } from "./queries";
import { contentTypes } from "./registry";
import type { ContentField, ContentType } from "./types";

/** «Feria del Libro» → «feria-del-libro-x7k2». El sufijo evita choques entre títulos iguales. */
export function makeSlug(title: string): string {
  const base = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
  const suffix = crypto.randomUUID().slice(0, 6);
  return base ? `${base}-${suffix}` : suffix;
}

type PublicationInsert = Database["public"]["Tables"]["publications"]["Insert"];

export async function createContent(
  type: ContentType,
  userId: string,
  values: Record<string, unknown>,
): Promise<string> {
  const title = String(values[contentTypes[type].titleColumn] ?? "");
  const row = await unwrap(
    table(type)
      .insert({ ...values, slug: makeSlug(title), created_by: userId } as PublicationInsert)
      .select("id")
      .single(),
  );
  return row.id;
}

/** Guarda solo si nadie más cambió la fila desde que se abrió. */
export async function saveContent(
  type: ContentType,
  current: ContentDetail,
  values: Record<string, unknown>,
): Promise<void> {
  const { data, error, status } = await table(type)
    .update(values as Partial<PublicationInsert>)
    .eq("id", current.id)
    .eq("updated_at", current.updated_at)
    .select("id");
  if (error) throw toPanelError({ ...error, status });
  if (data.length === 0) {
    throw new PanelError(
      "missing",
      "No se guardó: otra persona lo cambió o tu rol ya no lo permite. Copia tu texto y recarga la página.",
    );
  }
}

export function changeStatus(
  type: ContentType,
  current: ContentDetail,
  status: EditorialStatus,
  extra: Record<string, unknown> = {},
) {
  return saveContent(type, current, { ...extra, status });
}

/** Otra fecha de la misma presentación: un borrador nuevo con los mismos datos. */
export function copyEvent(row: ContentDetail, userId: string, startsAt: string) {
  const skip = new Set(["starts_at", "ends_at", "confirmation", "change_note"]);
  const values: Record<string, unknown> = {};
  for (const field of contentTypes.events.fields as readonly ContentField[]) {
    if (!skip.has(field.name)) values[field.name] = row[field.name] ?? null;
  }
  values["image_alt"] = row["image_alt"] ?? null;
  const start = Date.parse(String(row["starts_at"]));
  const end = row["ends_at"] ? Date.parse(String(row["ends_at"])) : null;
  values["starts_at"] = startsAt;
  values["ends_at"] =
    end === null ? null : new Date(Date.parse(startsAt) + end - start).toISOString();
  values["confirmation"] = "pending_confirmation";
  return createContent("events", userId, values);
}
