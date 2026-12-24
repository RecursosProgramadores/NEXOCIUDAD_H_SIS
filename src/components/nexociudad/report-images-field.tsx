import { useRef } from "react";
import { ImagePlus, ShieldAlert, X } from "lucide-react";

import type { useReportImages } from "@/hooks/use-report-images";
import { formatBytes, IMAGE_TYPES, MAX_IMAGES } from "@/lib/report-images";

export function ReportImagesField({
  photos,
  disabled,
  notice = "No subas rostros, placas, documentos ni información sensible. Muestra la vía o el lugar. Solo verá las fotos el equipo de moderación y no se publican.",
}: {
  photos: ReturnType<typeof useReportImages>;
  disabled: boolean;
  /** Advertencia sobre qué fotos subir. Cada formulario pide algo distinto. */
  notice?: string;
}) {
  const { images, problems, preparing } = photos;
  const input = useRef<HTMLInputElement>(null);
  const total = images.reduce((sum, image) => sum + image.blob.size, 0);
  const full = images.length >= MAX_IMAGES;

  function remove(id: string) {
    photos.remove(id);
    // El botón pulsado desaparece: sin esto, el teclado volvería al principio de la página.
    requestAnimationFrame(() => input.current?.focus());
  }

  return (
    <div className="nc-photos">
      <p id="aviso-fotos" className="nc-photos-notice">
        <ShieldAlert aria-hidden="true" />
        <span>{notice}</span>
      </p>
      {images.length > 0 && (
        <ul className="nc-photos-list" aria-label="Fotos agregadas">
          {images.map((image, index) => (
            <li key={image.id}>
              <img src={image.preview} alt={`Vista previa de la foto ${index + 1}`} />
              <span>{formatBytes(image.blob.size)}</span>
              <button
                type="button"
                aria-label={`Quitar la foto ${index + 1}`}
                disabled={disabled}
                onClick={() => remove(image.id)}
              >
                <X aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="nc-photos-add">
        {/* Con el cupo lleno sigue enfocable para que el teclado no pierda el sitio. */}
        <input
          ref={input}
          type="file"
          className="sr-only"
          accept={IMAGE_TYPES}
          multiple
          disabled={disabled || preparing}
          aria-disabled={full}
          aria-describedby="aviso-fotos estado-fotos"
          onClick={(event) => full && event.preventDefault()}
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            // Permite volver a elegir el mismo archivo después de quitarlo.
            event.target.value = "";
            if (files.length) void photos.add(files);
          }}
        />
        <ImagePlus aria-hidden="true" />
        {full ? "Ya agregaste 5 fotos" : images.length ? "Agregar otra foto" : "Agregar fotos"}
      </label>
      <p id="estado-fotos" className="nc-location-help" role="status">
        {preparing
          ? "Preparando las fotos…"
          : images.length
            ? `${images.length} de ${MAX_IMAGES} fotos, ${formatBytes(total)} en total después de reducirlas.`
            : "JPG, PNG o WebP. Hasta 5 fotos de 5 MB cada una y 15 MB en total."}
      </p>
      {problems.length > 0 && (
        <div className="nc-report-error" role="alert">
          {problems.map((problem) => (
            <p key={problem}>{problem}</p>
          ))}
        </div>
      )}
    </div>
  );
}
