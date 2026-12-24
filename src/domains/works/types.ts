// Tipos de Obras. Los datos que comparten todas las secciones siguen en `lib/city-item.ts`.
import type { CityItem, WorkInfo, WorkState } from "@/lib/city-item";

export type { WorkInfo, WorkState };
export type WorkItem = CityItem & { work: WorkInfo };

/** Familia de color. Siempre va con icono y texto. */
export type WorkTone = "planned" | "hiring" | "active" | "stopped" | "done" | "unknown";
