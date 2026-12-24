// Cuántas fotos se han subido.
import { Progress } from "@/components/ui/progress";
import type { Progressing } from "./uploads";

export function UploadProgress({ done, total }: Progressing) {
  const label = `Subiendo fotos: ${done} de ${total} listas`;
  return (
    <div className="nc-photos-progress">
      <p role="status">{label}. No cierres esta página.</p>
      <Progress value={(done / total) * 100} aria-label={label} />
    </div>
  );
}
