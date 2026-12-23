import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Download, Eye, EyeOff, ShieldAlert, X, ZoomIn, ZoomOut } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/panel/errors";
import { formatDateTime } from "@/lib/panel/format";
import {
  createImageLink,
  imageFileQuery,
  imageStatus,
  reportImagesQuery,
  reviewImage,
  type ImageDecision,
  type ReportImageRow,
} from "@/lib/panel/report-images";
import { formatBytes } from "@/lib/report-images";

import { DecisionDialog, type DecisionCopy } from "./decision-dialog";
import { ErrorText, QueryState, StatusBadge } from "./panel-states";
import { useTeamName } from "./review-history";

const copies: Record<ImageDecision, DecisionCopy & { done: string }> = {
  valid: {
    title: "Marcar como evidencia útil",
    description:
      "Indica que la foto sirve para comprobar el reporte. No la publica ni aprueba el reporte.",
    confirm: "Marcar como útil",
    done: "Foto marcada como evidencia útil",
  },
  sensitive: {
    title: "Marcar como sensible",
    description:
      "Úsalo si se ven rostros, placas, documentos u otros datos personales. Quedará oculta y se borrará en 7 días.",
    confirm: "Marcar como sensible",
    destructive: true,
    done: "Foto marcada como sensible",
  },
  invalid: {
    title: "Marcar como no válida",
    description:
      "Úsalo si no corresponde al reporte o no se distingue nada. Quedará oculta y se borrará en 7 días.",
    confirm: "Marcar como no válida",
    destructive: true,
    done: "Foto marcada como no válida",
  },
};

export function ReportImagesCard({ reportId }: { reportId: string }) {
  const images = useQuery(reportImagesQuery(reportId));
  const pending = images.data?.filter((image) => image.status === "pending").length ?? 0;
  return (
    <section className="nc-panel-card" aria-labelledby="fotos-reporte">
      <div className="nc-panel-photos-head">
        <h2 id="fotos-reporte">Fotos{images.data?.length ? ` (${images.data.length})` : ""}</h2>
        {pending > 0 && (
          <StatusBadge
            label={pending === 1 ? "1 sin revisar" : `${pending} sin revisar`}
            tone="waiting"
          />
        )}
      </div>
      <QueryState query={images} rows={2}>
        {(rows) =>
          rows.length === 0 ? (
            <p className="nc-panel-help">Este reporte no tiene fotos.</p>
          ) : (
            <>
              <p className="nc-panel-help">
                Una foto no prueba el hecho por sí sola: compruébala antes de decidir. Nunca se
                publica. Cada vez que abres o descargas una queda registrado.
              </p>
              <ul className="nc-panel-photos">
                {rows.map((image, index) => (
                  <ReportImageItem key={image.id} image={image} number={index + 1} />
                ))}
              </ul>
            </>
          )
        }
      </QueryState>
    </section>
  );
}

function ReportImageItem({ image, number }: { image: ReportImageRow; number: number }) {
  const queryClient = useQueryClient();
  const teamName = useTeamName();
  const [decision, setDecision] = useState<ImageDecision | null>(null);
  const isHidden = image.status === "sensitive" || image.status === "invalid";
  const [revealed, setRevealed] = useState(false);
  const download = useMutation({
    mutationFn: () => createImageLink(image.id, true),
    // El enlace responde como descarga, así que la página no cambia.
    onSuccess: (url) => window.location.assign(url),
  });
  const name = `foto ${number}`;

  async function confirm(values: FormData) {
    if (!decision) return;
    try {
      await reviewImage(image.id, decision, String(values.get("imageReason")));
      setRevealed(false);
      toast.success(copies[decision].done);
    } finally {
      // También tras un fallo: quizá otra persona ya la revisó.
      void queryClient.invalidateQueries({ queryKey: ["panel"] });
    }
  }

  return (
    <li>
      {isHidden && !revealed ? (
        <div className="nc-panel-photo is-hidden">
          <EyeOff aria-hidden="true" />
          <Button type="button" variant="outline" onClick={() => setRevealed(true)}>
            <Eye />
            Ver
            <span className="sr-only"> {name} de todos modos</span>
          </Button>
        </div>
      ) : (
        <Photo imageId={image.id} name={name} />
      )}
      <div className="nc-panel-photo-info">
        <p>
          <strong>Foto {number}</strong> <StatusBadge {...imageStatus[image.status]} />
        </p>
        <p className="nc-panel-help">
          Recibida el {formatDateTime(image.created_at)} · {image.width} × {image.height} px ·{" "}
          {formatBytes(image.byte_size)} · WebP
        </p>
        {image.reviewed_at && (
          <p>
            La revisó {teamName(image.reviewed_by)} el {formatDateTime(image.reviewed_at)}:{" "}
            {image.review_reason}
          </p>
        )}
        <details>
          <summary>Huella del archivo</summary>
          <p className="nc-panel-help">
            SHA-256: <code>{image.sha256}</code>
          </p>
        </details>
        <div className="nc-panel-photo-actions" role="group" aria-label={`Acciones de la ${name}`}>
          {image.status !== "valid" && (
            <Button type="button" variant="outline" onClick={() => setDecision("valid")}>
              <Check />
              Sirve como evidencia
            </Button>
          )}
          {image.status !== "sensitive" && (
            <Button
              type="button"
              variant="outline"
              className="nc-panel-reject"
              onClick={() => setDecision("sensitive")}
            >
              <ShieldAlert />
              Marcar como sensible
            </Button>
          )}
          {image.status !== "invalid" && (
            <Button
              type="button"
              variant="outline"
              className="nc-panel-reject"
              onClick={() => setDecision("invalid")}
            >
              <X />
              Marcar como no válida
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={download.isPending}
            onClick={() => download.mutate()}
          >
            <Download />
            Descargar
          </Button>
        </div>
        {download.error && <ErrorText>{errorMessage(download.error)}</ErrorText>}
      </div>
      {decision && (
        <DecisionDialog
          copy={copies[decision]}
          askReason={false}
          onClose={() => setDecision(null)}
          onConfirm={confirm}
        >
          <label className="nc-form-field">
            <span>
              Motivo de la decisión sobre la {name} <b>*</b>
            </span>
            <Textarea name="imageReason" required minLength={3} maxLength={500} rows={3} />
            <small>Queda en el historial del equipo. No incluyas datos personales.</small>
          </label>
        </DecisionDialog>
      )}
    </li>
  );
}

/** Convierte el archivo en una dirección local y la libera al dejar de usarla. */
function useObjectUrl(file: Blob | undefined) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!file) return;
    const created = URL.createObjectURL(file);
    setUrl(created);
    return () => {
      URL.revokeObjectURL(created);
      setUrl(undefined);
    };
  }, [file]);
  return url;
}

function Photo({ imageId, name }: { imageId: string; name: string }) {
  const file = useQuery(imageFileQuery(imageId));
  const url = useObjectUrl(file.data);
  const [open, setOpen] = useState(false);

  if (file.error) {
    return (
      <div className="nc-panel-photo is-hidden">
        <ErrorText>{errorMessage(file.error)}</ErrorText>
        <Button type="button" variant="outline" onClick={() => void file.refetch()}>
          Reintentar
          <span className="sr-only"> la {name}</span>
        </Button>
      </div>
    );
  }
  if (!url) {
    return (
      <div className="nc-panel-photo" role="status">
        <span className="sr-only">Cargando la {name}…</span>
        <Skeleton className="h-full w-full" />
      </div>
    );
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="nc-panel-photo" aria-label={`Ampliar la ${name}`}>
        <img src={url} alt="" />
        <span aria-hidden="true">
          <ZoomIn />
        </span>
      </DialogTrigger>
      {/* Al desmontarse, la próxima vez vuelve a abrirse sin ampliar. */}
      {open && <PhotoViewer url={url} name={name} />}
    </Dialog>
  );
}

const zoomLevels = [1, 1.5, 2, 3, 4];

function PhotoViewer({ url, name }: { url: string; name: string }) {
  const [level, setLevel] = useState(0);
  const zoom = zoomLevels[level] ?? 1;
  return (
    <DialogContent
      className="nc-panel-dialog nc-panel-viewer"
      onKeyDown={(event) => {
        if (event.key === "+") setLevel((value) => Math.min(value + 1, zoomLevels.length - 1));
        if (event.key === "-") setLevel((value) => Math.max(value - 1, 0));
      }}
    >
      <DialogTitle>Foto {name.replace("foto ", "")} del reporte</DialogTitle>
      <DialogDescription>
        Enviada por una persona, sin verificar. Usa + y − para ampliar, y las flechas para moverte.
      </DialogDescription>
      {/* Enfocable para poder desplazar la foto ampliada con el teclado. */}
      <div className="nc-panel-viewer-stage" role="region" aria-label="Foto ampliada" tabIndex={0}>
        <img
          src={url}
          alt="Foto enviada con el reporte, sin descripción"
          style={{ width: `${zoom * 100}%` }}
        />
      </div>
      <div className="nc-panel-viewer-tools">
        <Button
          type="button"
          variant="outline"
          aria-label="Reducir"
          aria-disabled={level === 0}
          onClick={() => setLevel(Math.max(level - 1, 0))}
        >
          <ZoomOut />
        </Button>
        <span role="status">{Math.round(zoom * 100)} %</span>
        <Button
          type="button"
          variant="outline"
          aria-label="Ampliar"
          aria-disabled={level === zoomLevels.length - 1}
          onClick={() => setLevel(Math.min(level + 1, zoomLevels.length - 1))}
        >
          <ZoomIn />
        </Button>
        <DialogClose asChild>
          <Button type="button">Cerrar</Button>
        </DialogClose>
      </div>
    </DialogContent>
  );
}
