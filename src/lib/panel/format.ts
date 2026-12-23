import type { Database } from "./database.types";

type Enums = Database["public"]["Enums"];

const timeZone = "America/Lima";
const dateTime = new Intl.DateTimeFormat("es-PE", {
  timeZone,
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const dateOnly = new Intl.DateTimeFormat("es-PE", { timeZone, day: "numeric", month: "short" });

export const formatDateTime = (value: string) => dateTime.format(new Date(value));
export const formatDate = (value: string) => dateOnly.format(new Date(value));

/** «3 h 20 min», «2 días 4 h». Para antigüedad y vigencia. */
export function formatDuration(milliseconds: number): string {
  const minutes = Math.max(0, Math.floor(milliseconds / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
  const days = Math.floor(hours / 24);
  const unit = days === 1 ? "día" : "días";
  return hours % 24 ? `${days} ${unit} ${hours % 24} h` : `${days} ${unit}`;
}

/** Perú no cambia de hora, así que el desfase es siempre -05:00. */
export const limaDayStart = (day: string) => `${day}T00:00:00-05:00`;
export const limaDayEnd = (day: string) => `${day}T23:59:59.999-05:00`;
export const toLimaInput = (iso: string) =>
  new Date(new Date(iso).getTime() - 5 * 3_600_000).toISOString().slice(0, 16);
export const fromLimaInput = (local: string) => new Date(`${local}:00-05:00`).toISOString();

export type Tone = "waiting" | "active" | "good" | "bad" | "off";

export const reportStatus: Record<Enums["report_status"], { label: string; tone: Tone }> = {
  pending: { label: "Pendiente", tone: "waiting" },
  in_review: { label: "En revisión", tone: "active" },
  verified: { label: "Aprobado", tone: "waiting" },
  referred: { label: "Derivado", tone: "active" },
  published: { label: "Publicado", tone: "good" },
  in_progress: { label: "En atención", tone: "active" },
  resolved: { label: "Resuelto", tone: "good" },
  rejected: { label: "Rechazado", tone: "bad" },
  duplicate: { label: "Duplicado", tone: "off" },
  archived: { label: "Archivado", tone: "off" },
};

export const closureStatus: Record<Enums["closure_status"], { label: string; tone: Tone }> = {
  active: { label: "Activo", tone: "good" },
  lifted: { label: "Levantado", tone: "off" },
  expired: { label: "Caducado", tone: "off" },
};

export const editorialStatus: Record<Enums["editorial_status"], { label: string; tone: Tone }> = {
  draft: { label: "Borrador", tone: "off" },
  in_review: { label: "En revisión", tone: "active" },
  approved: { label: "Aprobado", tone: "waiting" },
  published: { label: "Publicado", tone: "good" },
  needs_update: { label: "En actualización", tone: "waiting" },
  cancelled: { label: "Cancelado", tone: "bad" },
  finished: { label: "Finalizado", tone: "off" },
  archived: { label: "Archivado", tone: "off" },
};

export const sourceStatus: Record<Enums["source_status"], { label: string; tone: Tone }> = {
  proposed: { label: "Propuesta", tone: "waiting" },
  enabled: { label: "Habilitada", tone: "good" },
  paused: { label: "En pausa", tone: "off" },
  retired: { label: "Retirada", tone: "off" },
};

export const captureStatus: Record<Enums["capture_status"], { label: string; tone: Tone }> = {
  pending: { label: "Pendiente", tone: "waiting" },
  running: { label: "En curso", tone: "active" },
  succeeded: { label: "Correcta", tone: "good" },
  failed: { label: "Con error", tone: "bad" },
  unchanged: { label: "Sin cambios", tone: "off" },
  expired: { label: "Caducada", tone: "off" },
};

export const proposalStatus: Record<Enums["proposal_status"], { label: string; tone: Tone }> = {
  pending: { label: "Por revisar", tone: "waiting" },
  needs_changes: { label: "Cambios pedidos", tone: "active" },
  accepted: { label: "Aprobada", tone: "good" },
  rejected: { label: "Rechazada", tone: "bad" },
  archived: { label: "Archivada", tone: "off" },
};

export const reviewAction: Record<Enums["review_action"], string> = {
  approve: "Aprobó",
  reject: "Rechazó",
  request_review: "Tomó en revisión",
  request_info: "Pidió información",
  publish: "Publicó",
  edit_public: "Corrigió la ficha pública",
  start: "Pasó a atención",
  resolve: "Resolvió",
  duplicate: "Marcó como duplicado",
  refer: "Derivó a una autoridad",
  assign: "Cambió el responsable",
  set_priority: "Cambió la prioridad",
  expire: "Archivó o caducó",
  renew: "Renovó",
  lift: "Levantó el cierre",
};

export const verificationLevel: Record<Enums["verification_level"], string> = {
  unverified: "Sin verificar",
  verified: "Verificado",
  official: "Fuente oficial",
};

/** Etiqueta de un estado guardado como texto en el historial. */
export function historyStatus(status: string | null): string | undefined {
  if (!status) return undefined;
  const all: Record<string, { label: string }> = {
    ...closureStatus,
    ...reportStatus,
    // Nombre anterior de «Aprobado», guardado así en el historial.
    approved: { label: "Aprobado" },
  };
  return all[status]?.label ?? status;
}
