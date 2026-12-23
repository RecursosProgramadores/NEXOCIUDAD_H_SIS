// Textos del formulario según lo que se envía.
import { Lightbulb, Megaphone, PencilLine, TriangleAlert, type LucideIcon } from "lucide-react";

import type { ParticipationKind } from "@/lib/community";
import { ApiError } from "@/lib/nexociudad-api";

type KindCopy = {
  icon: LucideIcon;
  hint: string;
  heading: string;
  reference: string;
  referenceExample: string;
  description: string;
  /** Sin fecha, el formulario no la pide. */
  date?: [day: string, hour: string];
  submit: string;
  again: string;
};
export const copies: Record<ParticipationKind, KindCopy> = {
  report: {
    icon: TriangleAlert,
    hint: "Calles, basura, cortes, alumbrado…",
    heading: "¿Qué está pasando?",
    reference: "Calle o referencia",
    referenceExample: "Ej. cerca del parque principal",
    description: "Describe la situación, sin nombres ni datos de otras personas...",
    date: ["Fecha aproximada", "Hora aproximada"],
    submit: "Enviar reporte",
    again: "Enviar otro reporte",
  },
  idea: {
    icon: Lightbulb,
    hint: "Parques, ciclovías, cultura, ferias…",
    heading: "¿Qué te gustaría mejorar?",
    reference: "Calle o referencia",
    referenceExample: "Ej. parque del barrio, toda la avenida",
    description: "Cuenta tu idea y a quién ayudaría...",
    submit: "Enviar idea",
    again: "Enviar otra idea",
  },
  notice: {
    icon: Megaphone,
    hint: "Reuniones, campañas, talleres…",
    heading: "¿Qué quieres anunciar?",
    reference: "Calle o lugar de la actividad",
    referenceExample: "Ej. local comunal, plazuela",
    description: "Qué se hará, para quién es y quién lo organiza...",
    date: ["Fecha de la actividad", "Hora de inicio"],
    submit: "Enviar aviso",
    again: "Enviar otro aviso",
  },
  correction: {
    icon: PencilLine,
    hint: "Algo vencido, cambiado o equivocado",
    heading: "¿Qué hay que corregir?",
    reference: "Contenido que hay que corregir",
    referenceExample: "Ej. el título de la publicación o del evento",
    description: "Qué dice ahora, qué debería decir y cómo lo sabes...",
    submit: "Enviar corrección",
    again: "Enviar otra corrección",
  },
};

export function friendlyMessage(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : "No pudimos enviarlo. Revisa tu conexión e inténtalo de nuevo: no se duplicará.";
}
