import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ImagePlus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/panel/errors";
import { uploadEditorialImage } from "@/lib/panel/tourism";
import { IMAGE_TYPES } from "@/lib/report-images";

import { ErrorText } from "./panel-states";

/** Foto de una ficha: se sube desde el equipo y se guarda en WebP, o se pega un enlace. */
export function ImageField({
  name,
  label,
  value,
  onDirty,
}: {
  name: string;
  label: string;
  value: string;
  onDirty: () => void;
}) {
  const [url, setUrl] = useState(value);
  const picker = useRef<HTMLInputElement>(null);
  const change = (next: string) => {
    setUrl(next);
    onDirty();
  };
  const upload = useMutation({ mutationFn: uploadEditorialImage, onSuccess: change });
  const { isPending, reset } = upload;

  // Sin esto se podría guardar la ficha antes de que la foto termine de subir.
  useEffect(() => {
    picker.current?.setCustomValidity(isPending ? "Espera a que termine de subir la foto." : "");
  }, [isPending]);
  // «Descartar cambios» también devuelve la foto anterior.
  useEffect(() => {
    const form = picker.current?.form;
    const restore = () => {
      setUrl(value);
      reset();
    };
    form?.addEventListener("reset", restore);
    return () => form?.removeEventListener("reset", restore);
  }, [value, reset]);

  return (
    <div className="nc-form-field nc-panel-image">
      <input type="hidden" name={name} value={url} />
      {url && (
        <figure>
          <img src={url} alt="Vista previa de la imagen elegida" />
          <Button type="button" variant="outline" size="sm" onClick={() => change("")}>
            <Trash2 aria-hidden="true" />
            Quitar
          </Button>
        </figure>
      )}
      <label className="nc-panel-image-pick">
        <span>
          <ImagePlus aria-hidden="true" />
          {url ? `Cambiar: ${label.toLowerCase()}` : label}
        </span>
        <input
          ref={picker}
          type="file"
          accept={IMAGE_TYPES}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) upload.mutate(file);
            // Permite volver a elegir el mismo archivo si algo falló.
            event.target.value = "";
          }}
        />
        <small role="status">
          {isPending
            ? "Convirtiendo a WebP y subiendo…"
            : upload.isSuccess && url
              ? "Foto lista. Guarda para conservarla."
              : "JPG, PNG o WebP, hasta 5 MB. Se guarda en WebP. Solo fotos propias o con permiso."}
        </small>
      </label>
      {upload.error && <ErrorText>{errorMessage(upload.error)}</ErrorText>}
      {!url && (
        <details>
          <summary>Prefiero pegar un enlace</summary>
          <input
            type="url"
            aria-label={`${label}: enlace https`}
            placeholder="https://"
            pattern="https://.+"
            onKeyDown={(event) => {
              // Intro acepta el enlace; no debe guardar la ficha sin él.
              if (event.key !== "Enter") return;
              event.preventDefault();
              event.currentTarget.blur();
            }}
            onBlur={(event) => {
              if (event.target.value && event.target.validity.valid) change(event.target.value);
            }}
          />
        </details>
      )}
    </div>
  );
}
