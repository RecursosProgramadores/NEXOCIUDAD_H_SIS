// Lo que se ve después de enviar.
import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PENDING_CITIZEN } from "@/lib/alerts";
import { kindInfo, type ParticipationKind } from "@/lib/community";
import { FollowUpLink } from "../follow-up-page";
import { copies } from "./copy";
import { UploadProgress } from "./upload-progress";
import type { FailedImage, Progressing } from "./uploads";

/** Confirma la recepción. El enlace de seguimiento solo se entrega aquí, a quien envió. */
export function ReportSent({
  kind,
  token,
  savedPhotos,
  progress,
  failed,
  onRetry,
  onRestart,
}: {
  kind: ParticipationKind;
  token: string;
  savedPhotos: number;
  progress: Progressing | undefined;
  failed: FailedImage[];
  onRetry: () => void;
  onRestart: () => void;
}) {
  return (
    <div className="nc-page nc-content-page nc-report-page">
      <div className="nc-report-success" role="status">
        <span>
          <Check />
        </span>
        <p className="nc-eyebrow">{kindInfo[kind].name.toUpperCase()} · RECIBIDO</p>
        <h1>Gracias por ayudar a cuidar tu ciudad.</h1>
        {kind === "report" && (
          <p>
            <strong>{PENDING_CITIZEN}.</strong>
          </p>
        )}
        <p>
          {kind === "correction"
            ? "El equipo de NexoCiudad la comprobará y corregirá el contenido si hace falta."
            : "El equipo de NexoCiudad lo revisará antes de publicar nada."}{" "}
          Si es una emergencia, llama al 105 (Policía) o al 116 (Bomberos).
        </p>
        {savedPhotos > 0 && (
          <p>
            {savedPhotos === 1
              ? "Recibimos 1 foto. Solo la verá el equipo que revisa."
              : `Recibimos ${savedPhotos} fotos. Solo las verá el equipo que revisa.`}
          </p>
        )}
        {token && <FollowUpLink token={token} />}
        {progress && <UploadProgress {...progress} />}
        {!progress && failed.length > 0 && (
          <div className="nc-report-error">
            <p>
              Tu envío está guardado, pero{" "}
              {failed.length === 1 ? "no pudimos agregar 1 foto" : `faltan ${failed.length} fotos`}:
            </p>
            <ul>
              {failed.map((item) => (
                <li key={item.image.id}>
                  «{item.image.original.name}»: {item.message}
                </li>
              ))}
            </ul>
            {failed.some((item) => item.canRetry) && (
              <button type="button" onClick={onRetry}>
                Reintentar las fotos
              </button>
            )}
          </div>
        )}
        <div className="nc-success-actions">
          <Button type="button" variant="default" onClick={onRestart}>
            {copies[kind].again}
          </Button>
          <Button asChild variant="outline">
            <Link to="/">Volver al inicio</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
