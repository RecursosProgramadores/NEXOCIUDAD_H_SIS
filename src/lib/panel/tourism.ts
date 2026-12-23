import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import type { Database } from "@/lib/panel/database.types";
import { ImageProblem, prepareImage } from "@/lib/report-images";
import { getSupabase } from "@/lib/supabase";
import { parseYoutubeId, topicNames, youtubeUrl } from "@/lib/tourism";

import { PanelError, toPanelError, unwrap } from "./errors";
import { DEFAULT_LICENSE, imageAlt } from "./image-details";
import { cleanSearch, PAGE_SIZE } from "./reports";

/** Provincias con sus distritos, en el orden de la base. */
export const territoryQuery = queryOptions({
  queryKey: ["panel", "territory"],
  queryFn: () =>
    unwrap(
      getSupabase()
        .from("provinces")
        .select("id,name,districts(id,name,position)")
        .order("position")
        .order("position", { referencedTable: "districts" }),
    ),
  staleTime: 5 * 60_000,
});

export const missingFilters = {
  ubicacion: "Ubicación sin comprobar",
  descripcion: "Sin descripción",
  verificacion: "Sin fecha de verificación",
} as const;

const optionalId = z.string().uuid().optional().catch(undefined);
export const tourismFiltersSchema = z.object({
  estado: z
    .enum(["draft", "in_review", "approved", "published", "archived", "todos"])
    .catch("todos")
    .default("todos"),
  provincia: optionalId,
  distrito: optionalId,
  tema: z
    .string()
    .refine((topic) => topic in topicNames)
    .optional()
    .catch(undefined),
  falta: z.enum(["ubicacion", "descripcion", "verificacion"]).optional().catch(undefined),
  destacados: z.literal(true).optional().catch(undefined),
  q: z.string().max(80).optional().catch(undefined),
  pagina: z.number().int().min(1).max(5000).catch(1).default(1),
});
export type TourismFilters = z.output<typeof tourismFiltersSchema>;

export const tourismListQuery = (filters: TourismFilters) =>
  queryOptions({
    queryKey: ["panel", "content", "tourism", "list", filters],
    queryFn: async () => {
      let query = getSupabase()
        .from("places")
        .select(
          "id,name,status,is_demo,topics,description,latitude,location_verified_on,verified_on,featured_position,district:districts!inner(name,province_id,province:provinces(name)),media:place_media(kind,status)",
          { count: "exact" },
        )
        .not("topics", "eq", "{}");
      if (filters.estado !== "todos") query = query.eq("status", filters.estado);
      if (filters.provincia) query = query.eq("district.province_id", filters.provincia);
      if (filters.distrito) query = query.eq("district_id", filters.distrito);
      if (filters.tema) query = query.contains("topics", [filters.tema]);
      if (filters.falta === "ubicacion") query = query.is("location_verified_on", null);
      if (filters.falta === "descripcion") query = query.eq("description", "");
      if (filters.falta === "verificacion") query = query.is("verified_on", null);
      if (filters.destacados) query = query.not("featured_position", "is", null);
      const text = cleanSearch(filters.q ?? "");
      if (text) query = query.ilike("name", `%${text}%`);
      const first = (filters.pagina - 1) * PAGE_SIZE;
      const { data, error, count, status } = await query
        .order("featured_position", { nullsFirst: false })
        .order("name")
        .range(first, first + PAGE_SIZE - 1);
      if (error?.code === "PGRST103") return { rows: [], total: count ?? 0 };
      if (error) throw toPanelError({ message: error.message, code: error.code, status });
      return { rows: data ?? [], total: count ?? 0 };
    },
  });
export type TourismRow = Awaited<
  ReturnType<NonNullable<ReturnType<typeof tourismListQuery>["queryFn"]>>
>["rows"][number];

/** Lo que falta en una ficha, para verlo sin abrirla. */
export function missingData(
  row: Pick<TourismRow, "description" | "latitude" | "location_verified_on" | "verified_on"> & {
    media: { status: string }[];
  },
): string[] {
  const pending = row.media.filter((item) => item.status === "pending").length;
  return [
    !row.description && "Sin descripción",
    row.latitude === null
      ? "Sin ubicación"
      : !row.location_verified_on && "Ubicación por comprobar",
    !row.verified_on && "Sin verificar",
    pending > 0 && `${pending} ${pending === 1 ? "foto o video" : "fotos o videos"} por revisar`,
  ].filter((item): item is string => !!item);
}

const placeKey = (placeId: string, part: string) => ["panel", "tourism", placeId, part];

/** Ficha dueña de las fotos y videos: un lugar turístico o un evento cultural. */
export type MediaOwner =
  | { table: "place_media"; column: "place_id"; id: string }
  | { table: "cultural_media"; column: "group_id" | "publication_id"; id: string };
export const placeOwner = (id: string): MediaOwner => ({
  table: "place_media",
  column: "place_id",
  id,
});
export const groupOwner = (id: string): MediaOwner => ({
  table: "cultural_media",
  column: "group_id",
  id,
});
export const newsOwner = (id: string): MediaOwner => ({
  table: "cultural_media",
  column: "publication_id",
  id,
});
// Las dos tablas tienen las mismas columnas; se tipa como una y se filtra por su dueño.
const mediaTable = (owner: Pick<MediaOwner, "table">) =>
  getSupabase().from(owner.table as "place_media");

export const placeMediaQuery = (owner: MediaOwner) =>
  queryOptions({
    queryKey: [...placeKey(owner.id, "media"), owner.table],
    queryFn: () =>
      unwrap(
        mediaTable(owner)
          .select(
            "id,kind,url,youtube_id,title,alt_text,author,license,license_url,source_url,is_official,status,created_at,reviewed_by,reviewed_at",
          )
          .eq(owner.column as "place_id", owner.id)
          .order("position")
          .order("created_at"),
      ),
  });
export type PlaceMedia = Awaited<
  ReturnType<NonNullable<ReturnType<typeof placeMediaQuery>["queryFn"]>>
>[number];
export type MediaStatus = "pending" | "approved" | "rejected";

export const placeSourcesQuery = (placeId: string) =>
  queryOptions({
    queryKey: placeKey(placeId, "sources"),
    queryFn: () =>
      unwrap(
        getSupabase()
          .from("place_sources")
          .select("id,title,url,is_official,checked_on")
          .eq("place_id", placeId)
          .order("is_official", { ascending: false })
          .order("created_at"),
      ),
  });

export const placeNotesQuery = (placeId: string) =>
  queryOptions({
    queryKey: placeKey(placeId, "notes"),
    queryFn: async () => {
      const rows = await unwrap(
        getSupabase().from("place_internal").select("pending_notes").eq("place_id", placeId),
      );
      return rows[0]?.pending_notes ?? "";
    },
    refetchOnWindowFocus: false,
  });

const read = (form: FormData, name: string) => String(form.get(name) ?? "").trim() || null;

/** Solo enlaces web seguros: ni `javascript:` ni direcciones sin cifrar. */
function secureUrl(value: string | null, label: string): string {
  if (!value || !URL.canParse(value) || new URL(value).protocol !== "https:")
    throw new PanelError("validation", `${label}: escribe un enlace que empiece por https://`);
  return value;
}

const bucket = "editorial-images";
export const isEditorialImage = (url: string) =>
  url.includes(`/storage/v1/object/public/${bucket}/`);

/** Reduce la foto, la pasa a WebP sin datos ocultos y la guarda. Devuelve su enlace. */
export async function uploadEditorialImage(file: File): Promise<string> {
  let blob: Blob;
  try {
    const image = await prepareImage(file, []);
    URL.revokeObjectURL(image.preview);
    blob = image.blob;
  } catch (error) {
    if (error instanceof ImageProblem) {
      throw new PanelError("validation", `La foto ${error.message}`);
    }
    throw error;
  }
  if (blob.type !== "image/webp") {
    throw new PanelError(
      "validation",
      "Este navegador no puede convertir la foto a WebP. Usa Chrome, Edge o Firefox.",
    );
  }
  const storage = getSupabase().storage.from(bucket);
  const { data, error } = await storage.upload(`${crypto.randomUUID()}.webp`, blob, {
    contentType: "image/webp",
    cacheControl: "31536000",
  });
  if (error) throw new PanelError("other", "No se pudo guardar la foto. Inténtalo de nuevo.");
  return storage.getPublicUrl(data.path).data.publicUrl;
}

/**
 * Valores de una foto o video a partir del formulario. Licencia, origen y descripción no se
 * piden: se completan solos, y se conservan los que ya tenía la misma foto.
 */
export function readMediaForm(
  kind: "image" | "video",
  form: FormData,
  current?: Pick<
    PlaceMedia,
    "url" | "license" | "license_url" | "source_url" | "alt_text" | "is_official"
  >,
) {
  const shared = {
    kind,
    title: read(form, "title") ?? "",
    author: read(form, "author"),
    is_official: kind === "video" ? form.has("is_official") : (current?.is_official ?? false),
  };
  if (kind === "video") {
    const id = parseYoutubeId(read(form, "url") ?? "");
    if (!id) throw new PanelError("validation", "Ese enlace no es de un video de YouTube.");
    return { ...shared, url: youtubeUrl(id), youtube_id: id, source_url: youtubeUrl(id) };
  }
  const url = secureUrl(read(form, "url"), "Enlace de la imagen");
  // Otra imagen no hereda la licencia ni el origen de la anterior.
  const kept = current?.url === url ? current : undefined;
  return {
    ...shared,
    url,
    source_url: kept?.source_url ?? url,
    license: kept?.license ?? DEFAULT_LICENSE,
    license_url: kept?.license_url ?? null,
    alt_text: kept?.alt_text ?? imageAlt(shared.title),
  };
}

export async function addMedia(
  owner: MediaOwner,
  userId: string,
  kind: "image" | "video",
  form: FormData,
) {
  await unwrap(
    mediaTable(owner)
      .insert({
        ...readMediaForm(kind, form),
        [owner.column]: owner.id,
        created_by: userId,
      } as Database["public"]["Tables"]["place_media"]["Insert"])
      .select("id")
      .single(),
  );
}

export async function updateMedia(
  owner: Pick<MediaOwner, "table">,
  media: PlaceMedia,
  form: FormData,
) {
  await unwrap(
    mediaTable(owner)
      .update(readMediaForm(media.kind === "video" ? "video" : "image", form, media))
      .eq("id", media.id)
      .select("id")
      .single(),
  );
}

export async function reviewMedia(
  owner: Pick<MediaOwner, "table">,
  id: string,
  status: MediaStatus,
) {
  await unwrap(mediaTable(owner).update({ status }).eq("id", id).select("id").single());
}

export async function addSource(placeId: string, userId: string, form: FormData) {
  await unwrap(
    getSupabase()
      .from("place_sources")
      .insert({
        place_id: placeId,
        created_by: userId,
        title: read(form, "title") ?? "",
        url: secureUrl(read(form, "url"), "Enlace"),
        is_official: form.has("is_official"),
      })
      .select("id")
      .single(),
  );
}

export async function removeSource(id: string) {
  await unwrap(getSupabase().from("place_sources").delete().eq("id", id).select("id").single());
}

export async function saveNotes(placeId: string, notes: string) {
  await unwrap(
    getSupabase()
      .from("place_internal")
      .upsert({ place_id: placeId, pending_notes: notes.trim() || null })
      .select("place_id")
      .single(),
  );
}
