import { Link } from "@tanstack/react-router";
import { ChevronDown, ChevronsUp, Equal, Image, MailQuestion } from "lucide-react";

import { CategoryIcon } from "@/components/nexociudad/shared";
import { useNow } from "@/hooks/use-now";
import { kindInfo } from "@/lib/community";
import { isKind } from "@/lib/panel/community";
import { formatDateTime, formatDuration, reportStatus } from "@/lib/panel/format";
import type { ReportArea, ReportRow } from "@/lib/panel/reports";

import { StatusBadge, TestBadge } from "./panel-states";

export const priorityNames: Record<number, string> = { 1: "Alta", 2: "Media", 3: "Baja" };

const priorityIcons: Record<number, typeof Equal> = { 1: ChevronsUp, 2: Equal, 3: ChevronDown };

/** Prioridad con icono y texto; la alta además se destaca en amarillo. */
export function Priority({ level }: { level: number }) {
  const Icon = priorityIcons[level];
  return (
    <span className={`nc-panel-priority${level === 1 ? " is-high" : ""}`}>
      {Icon && <Icon aria-hidden="true" />}
      {priorityNames[level]}
    </span>
  );
}

/** Cuántas fotos trae el reporte y si falta revisar alguna. */
function PhotoCount({ images }: { images: ReportRow["images"] }) {
  if (!images.length) return null;
  const pending = images.filter((image) => image.status === "pending").length;
  return (
    <span className="nc-panel-photo-count">
      <Image aria-hidden="true" />
      {images.length === 1 ? "1 foto" : `${images.length} fotos`}
      {pending > 0 && ` · ${pending} sin revisar`}
    </span>
  );
}

export function ReportsTable({
  rows,
  caption,
  area,
}: {
  rows: ReportRow[];
  caption: string;
  area?: ReportArea;
}) {
  const now = useNow(60_000);
  return (
    <table className="nc-panel-table">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Lugar</th>
          <th scope="col">Tipo</th>
          <th scope="col">Distrito</th>
          <th scope="col">Prioridad</th>
          <th scope="col">Recibido</th>
          <th scope="col">Estado</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <th scope="row">
              <Link
                to={area ? "/panel/seguridad/$id" : "/panel/comunidad/$id"}
                params={{ id: row.id }}
              >
                {row.street_reference}
              </Link>
              {row.is_test && <TestBadge />}
              <PhotoCount images={row.images} />
            </th>
            <td data-label="Tipo">
              <span className="nc-panel-kind">
                <CategoryIcon name={row.category.icon} />
                {row.topic?.label ?? row.category.short_title}
              </span>
              <small>{isKind(row.kind) && kindInfo[row.kind].name}</small>
            </td>
            <td data-label="Distrito">{row.district.name}</td>
            <td data-label="Prioridad">
              <Priority level={row.priority} />
            </td>
            <td data-label="Recibido">
              <time dateTime={row.created_at} title={formatDateTime(row.created_at)}>
                hace {formatDuration(now - Date.parse(row.created_at))}
              </time>
            </td>
            <td data-label="Estado">
              <StatusBadge {...reportStatus[row.status]} />
              {row.awaiting_info && (
                <small className="nc-panel-waiting">
                  <MailQuestion aria-hidden="true" />
                  Espera respuesta
                </small>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
