// Fotos que acompañan a un envío ya guardado.
import { ApiError } from "@/lib/nexociudad-api";
import type { ReportImage } from "@/lib/report-images";

export type FailedImage = { image: ReportImage; message: string; canRetry: boolean };

/** El reporte ya está guardado: una foto que falla no lo anula. */
export function uploadFailure(image: ReportImage, error: unknown): FailedImage {
  const known = error instanceof ApiError;
  return {
    image,
    message: known ? error.message : "Se cortó la conexión.",
    // 4xx: el servidor ya decidió que no la acepta y repetir daría lo mismo.
    canRetry: !known || error.status >= 500,
  };
}

export type Progressing = { done: number; total: number };
