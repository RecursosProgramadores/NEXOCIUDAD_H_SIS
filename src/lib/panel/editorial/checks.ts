// Comprobaciones que comparten varios formularios. La base las repite: aquí solo se explican antes.
import { limaToday } from "@/lib/lima-time";
import { PanelError } from "../errors";

/** Un documento por línea: «Título | enlace». */
export function checkedDocuments(value: unknown): string[] | null {
  const lines = value as string[];
  if (lines.some((line) => !/^[^|]{3,120} \| https?:\/\/[^\s|]+$/.test(line)))
    throw new PanelError("validation", "Escribe cada documento así: Resolución | https://…");
  return lines.length ? lines : null;
}

/** Un avance sin fecha, o con una que aún no llega, no se puede comprobar. */
export function checkProgress(value: unknown, on: unknown, today: string) {
  if ((value === null) !== (on === null))
    throw new PanelError("validation", "El avance necesita su porcentaje y su fecha.");
  if (on !== null && String(on) > today)
    throw new PanelError("validation", "La fecha del avance no puede ser futura.");
}

/** De dónde sale el punto y cuándo se comprobó. Si no se movió, conserva lo que tenía. */
export function placed(values: Record<string, unknown>, current?: Record<string, unknown>) {
  if (values["latitude"] === null || values["longitude"] === null)
    return { location_source: null, location_verified_on: null };
  const moved =
    values["latitude"] !== current?.["latitude"] || values["longitude"] !== current?.["longitude"];
  return {
    location_source:
      (!moved && current?.["location_source"]) || "Punto comprobado por el equipo de NexoCiudad",
    location_verified_on:
      (!moved && current?.["location_verified_on"]) || (values["verified_on"] ?? limaToday()),
  };
}

/** Nadie es «el mejor» sin pruebas: ni en la ficha ni en un anuncio. */
export function noSuperlatives(...texts: unknown[]) {
  if (
    texts.some((text) => /\b(el|la|los|las) mejor(es)?\b|n[úu]mero (uno|1)\b/i.test(String(text)))
  )
    throw new PanelError(
      "validation",
      "Quita «el mejor» o «número uno»: no podemos afirmarlo sin pruebas.",
    );
}

/** «-9.93, -76.24» por línea → [[-9.93, -76.24], …]. Vacío es null. */
export function readRoute(text: string): number[][] | null {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return null;
  const points = lines.map((line) => line.split(/[,;\s]+/).map(Number));
  if (lines.length < 2 || points.some((point) => point.length !== 2 || point.some(Number.isNaN))) {
    throw new PanelError(
      "validation",
      "El trazado necesita al menos dos puntos, uno por línea, como «-9.93062, -76.24223».",
    );
  }
  return points;
}
