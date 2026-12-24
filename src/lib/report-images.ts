// Fotos de un reporte: comprobación, conversión a WebP y subida. El servidor repite todas las
// comprobaciones; las de aquí sirven para avisar antes de enviar y para subir menos datos.
import { ApiError, getApiConfig, requireConfig } from "@/lib/nexociudad-api";

export const MAX_IMAGES = 5;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 15 * 1024 * 1024;
export const IMAGE_TYPES = "image/jpeg,image/png,image/webp";
const MAX_SIDE = 2048;

export type ReportImage = {
  /** Se reutiliza al reintentar: el servidor no guarda dos veces la misma foto. */
  id: string;
  original: File;
  /** Lo que se envía: reducido y sin los datos ocultos del archivo original. */
  blob: Blob;
  preview: string;
};

export class ImageProblem extends Error {}

export const formatBytes = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;

/** Reconoce el formato por su contenido: la extensión y el tipo declarado se pueden falsear. */
async function isAllowedImage(file: Blob) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const text = String.fromCharCode(...bytes);
  return (
    text.startsWith("\xff\xd8\xff") ||
    text.startsWith("\x89PNG\r\n\x1a\n") ||
    (text.startsWith("RIFF") && text.endsWith("WEBP"))
  );
}

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.82));

/** Dibuja la foto de nuevo en WebP y a 2048 px como máximo. Así se pierden EXIF, GPS y demás. */
async function convert(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new ImageProblem("está dañada y no se puede abrir.");
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new ImageProblem("no se pudo preparar en este navegador.");
  // Un JPG no admite transparencia: sin fondo, saldría negra.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const webp = await toBlob(canvas, "image/webp");
  // Safari no crea WebP y devuelve otro formato: se envía JPG y lo convierte el servidor.
  const blob = webp?.type === "image/webp" ? webp : await toBlob(canvas, "image/jpeg");
  if (!blob || blob.size > MAX_IMAGE_BYTES) {
    throw new ImageProblem("no se pudo preparar en este navegador.");
  }
  return blob;
}

/** Comprueba un archivo elegido y lo deja listo para enviar. */
export async function prepareImage(file: File, current: ReportImage[]): Promise<ReportImage> {
  if (current.length >= MAX_IMAGES) {
    throw new ImageProblem(`no se agregó: el máximo es ${MAX_IMAGES} fotos.`);
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new ImageProblem(`pesa ${formatBytes(file.size)} y el máximo es 5 MB.`);
  }
  if (current.reduce((sum, image) => sum + image.original.size, file.size) > MAX_TOTAL_BYTES) {
    throw new ImageProblem("no se agregó: entre todas superarían los 15 MB.");
  }
  if (!(await isAllowedImage(file))) {
    throw new ImageProblem("no es una foto JPG, PNG o WebP.");
  }
  const repeated = current.some(
    ({ original }) =>
      original.name === file.name &&
      original.size === file.size &&
      original.lastModified === file.lastModified,
  );
  if (repeated) throw new ImageProblem("ya estaba agregada.");
  const blob = await convert(file);
  return { id: crypto.randomUUID(), original: file, blob, preview: URL.createObjectURL(blob) };
}

/** Sube una foto del reporte que se acaba de enviar. El reporte se identifica con `clientToken`. */
export async function uploadReportImage(
  clientToken: string,
  image: Pick<ReportImage, "id" | "blob">,
  config = getApiConfig(),
): Promise<void> {
  const { url, publishableKey } = requireConfig(config);
  const response = await fetch(`${url}/functions/v1/report-image`, {
    method: "POST",
    headers: {
      apikey: publishableKey,
      "Content-Type": image.blob.type,
      "x-client-token": clientToken,
      "x-file-id": image.id,
    },
    body: image.blob,
    signal: AbortSignal.timeout(60_000),
  });
  if (response.ok) return;
  const body = (await response.json().catch(() => null)) as { message?: unknown } | null;
  throw new ApiError(
    typeof body?.message === "string" ? body.message : "No pudimos guardar la foto.",
    response.status,
  );
}
