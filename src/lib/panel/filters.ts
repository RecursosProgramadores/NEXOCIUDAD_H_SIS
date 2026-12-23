// Filtros de los listados del panel. Viven en la dirección de la página, así que cada ruta los
// necesita al arrancar la web: aquí no se importa nada de sesión, consultas ni formularios, para
// que quien visita la web pública no los descargue.
import { z } from "zod";

import { participationKinds } from "@/lib/community";
import { jobModalities, jobSectors } from "@/lib/jobs";
import { topicNames } from "@/lib/tourism";

export const PAGE_SIZE = 20;

const optionalId = z.string().uuid().optional().catch(undefined);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const keyOf = (labels: Record<string, string>) =>
  z
    .string()
    .refine((value) => value in labels)
    .optional()
    .catch(undefined);

export const contentStatuses = [
  "draft",
  "in_review",
  "approved",
  "published",
  "needs_update",
  "cancelled",
  "finished",
  "archived",
] as const;

export const contentFiltersSchema = z.object({
  estado: z
    .enum([...contentStatuses, "por_confirmar", "todos"])
    .catch("todos")
    .default("todos"),
  q: z.string().max(80).optional().catch(undefined),
  /** Solo en fichas culturales: las de la Ruta de los Negritos. */
  ruta: z.literal("negritos").optional().catch(undefined),
  /** Solo lo de una categoría. */
  categoria: z.literal("salud").optional().catch(undefined),
  pagina: z.number().int().min(1).max(5000).catch(1).default(1),
});
export type ContentFilters = z.output<typeof contentFiltersSchema>;

/** Filtros de la bandeja. Viven en la URL para poder compartir y volver atrás. */
export const reportFiltersSchema = z.object({
  estado: z
    .enum([
      "pending",
      "in_review",
      "verified",
      "referred",
      "published",
      "in_progress",
      "resolved",
      "rejected",
      "duplicate",
      "archived",
      "todos",
    ])
    .catch("pending")
    .default("pending"),
  distrito: z.string().uuid().optional().catch(undefined),
  clase: z.enum(participationKinds).optional().catch(undefined),
  tema: z
    .string()
    .regex(/^[a-z0-9-]{2,60}$/)
    .optional()
    .catch(undefined),
  /** Categoría general. La usa la página de cierres. */
  tipo: z.string().uuid().optional().catch(undefined),
  responsable: z.enum(["mio", "nadie"]).optional().catch(undefined),
  desde: day.optional().catch(undefined),
  hasta: day.optional().catch(undefined),
  q: z.string().max(80).optional().catch(undefined),
  orden: z.enum(["prioridad", "antiguos", "recientes"]).catch("prioridad").default("prioridad"),
  pagina: z.number().int().min(1).max(5000).catch(1).default(1),
});
export type ReportFilters = z.output<typeof reportFiltersSchema>;

export const tourismFiltersSchema = z.object({
  estado: z
    .enum(["draft", "in_review", "approved", "published", "archived", "todos"])
    .catch("todos")
    .default("todos"),
  provincia: optionalId,
  distrito: optionalId,
  tema: z
    .string()
    .refine((topic) => topic in topicNames)
    .optional()
    .catch(undefined),
  falta: z.enum(["ubicacion", "descripcion", "verificacion"]).optional().catch(undefined),
  destacados: z.literal(true).optional().catch(undefined),
  q: z.string().max(80).optional().catch(undefined),
  pagina: z.number().int().min(1).max(5000).catch(1).default(1),
});
export type TourismFilters = z.output<typeof tourismFiltersSchema>;

export const jobFiltersSchema = z.object({
  estado: z
    .enum(["draft", "in_review", "approved", "published", "archived", "todos"])
    .catch("todos")
    .default("todos"),
  fuente: optionalId,
  distrito: optionalId,
  sector: keyOf(jobSectors),
  modalidad: keyOf(jobModalities),
  avisos: z.literal(true).optional().catch(undefined),
  q: z.string().max(80).optional().catch(undefined),
  pagina: z.number().int().min(1).max(5000).catch(1).default(1),
});
export type JobPanelFilters = z.output<typeof jobFiltersSchema>;

export const messageStatuses = ["new", "answered", "archived"] as const;
export const messageFiltersSchema = z.object({
  estado: z.enum(messageStatuses).catch("new").default("new"),
  pagina: z.number().int().min(1).max(5000).catch(1).default(1),
});
export type MessageFilters = z.output<typeof messageFiltersSchema>;

export const reviewFiltersSchema = z.object({
  estado: z
    .enum(["pending", "needs_changes", "accepted", "rejected", "archived", "todos"])
    .catch("pending")
    .default("pending"),
  fuente: z.string().uuid().optional().catch(undefined),
  pagina: z.number().int().min(1).max(5000).catch(1).default(1),
});
export type ReviewFilters = z.output<typeof reviewFiltersSchema>;

/** Días que abarca el resumen. */
export const dashboardPeriods = [7, 30, 90] as const;
