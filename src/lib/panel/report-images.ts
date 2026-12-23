import { FunctionsFetchError, FunctionsHttpError } from "@supabase/supabase-js";
import { queryOptions } from "@tanstack/react-query";

import { getSupabase } from "@/lib/supabase";

import type { Database } from "./database.types";
import { PanelError, unwrap } from "./errors";
import type { Tone } from "./format";

type ImageStatus = Database["public"]["Enums"]["report_image_status"];
export type ImageDecision = Exclude<ImageStatus, "pending">;

export const imageStatus: Record<ImageStatus, { label: string; tone: Tone }> = {
  pending: { label: "Pendiente de revisión", tone: "waiting" },
  valid: { label: "Sirve como evidencia", tone: "good" },
  invalid: { label: "No válida", tone: "off" },
  sensitive: { label: "Sensible", tone: "bad" },
};

export const reportImagesQuery = (reportId: string) =>
  queryOptions({
    queryKey: ["panel", "reports", "images", reportId],
    queryFn: () =>
      unwrap(
        getSupabase()
          .from("citizen_report_images")
          .select(
            "id,status,mime_type,byte_size,width,height,sha256,created_at,reviewed_by,reviewed_at,review_reason",
          )
          .eq("report_id", reportId)
          .not("stored_at", "is", null)
          .order("created_at"),
      ),
  });
export type ReportImageRow = Awaited<
  ReturnType<NonNullable<ReturnType<typeof reportImagesQuery>["queryFn"]>>
>[number];

/** Pide un enlace que vence en 60 segundos. El servidor comprueba el rol y anota el acceso. */
export async function createImageLink(imageId: string, download = false): Promise<string> {
  const { data, error } = await getSupabase().functions.invoke<{ url: string }>(
    "report-image-link",
    { body: { imageId, download } },
  );
  if (data?.url) return data.url;
  if (error instanceof FunctionsFetchError) {
    throw new PanelError("network", "Sin conexión con NexoCiudad. Revisa tu red y reintenta.");
  }
  const status = error instanceof FunctionsHttpError ? (error.context as Response).status : 0;
  if (status === 401) {
    throw new PanelError("auth", "Tu sesión venció. Vuelve a iniciar sesión.");
  }
  if (status === 403) throw new PanelError("permission", "Tu rol no permite ver las fotos.");
  if (status === 404) {
    throw new PanelError("missing", "Esta foto ya no existe: su plazo de conservación terminó.");
  }
  throw new PanelError("other", "No pudimos abrir la foto. Inténtalo de nuevo.");
}

/**
 * La foto en sí. Se queda en memoria mientras se ve, así que ampliarla no pide otro enlace. Su
 * clave no empieza por "panel" para que una decisión no la descargue otra vez, y no se vuelve a
 * pedir sola: cada petición cuenta como un acceso en la auditoría.
 */
export const imageFileQuery = (imageId: string) =>
  queryOptions({
    queryKey: ["report-image-file", imageId],
    queryFn: async () => {
      const url = await createImageLink(imageId);
      const response = await fetch(url, { cache: "no-store" }).catch(() => undefined);
      if (!response?.ok) {
        throw new PanelError("network", "No pudimos descargar la foto. Inténtalo de nuevo.");
      }
      return response.blob();
    },
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });

export async function reviewImage(imageId: string, status: ImageDecision, reason: string) {
  await unwrap(
    getSupabase().rpc("review_report_image", {
      p_image_id: imageId,
      p_status: status,
      p_reason: reason.trim(),
    }),
  );
}
