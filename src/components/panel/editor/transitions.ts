// Qué dice cada botón del circuito editorial y a qué estados se puede pasar.
import type { ContentType } from "@/lib/panel/content";
import { allowedTransitions, type EditorialStatus, type Role } from "@/lib/panel/permissions";
import type { DecisionCopy } from "../decision-dialog";

const transitionCopy: Record<EditorialStatus, DecisionCopy & { button: string }> = {
  in_review: {
    button: "Enviar a revisión",
    title: "Enviar a revisión",
    description: "Una persona verificadora lo revisará. Guarda antes los cambios pendientes.",
    confirm: "Enviar a revisión",
  },
  draft: {
    button: "Devolver a borrador",
    title: "Devolver a borrador",
    description: "Se podrá editar de nuevo y perderá la aprobación que tuviera.",
    confirm: "Devolver a borrador",
  },
  approved: {
    button: "Aprobar",
    title: "Aprobar esta versión",
    description: "Confirma que revisaste la fuente. Aún no se publica: ese es el paso siguiente.",
    confirm: "Aprobar",
  },
  published: {
    button: "Publicar",
    title: "Publicar",
    description: "Aparecerá en la web pública y cualquier persona podrá leerlo.",
    confirm: "Publicar",
  },
  needs_update: {
    button: "Marcar en actualización",
    title: "Marcar en actualización",
    description:
      "Seguirá en la web, rotulada, pero deja de mostrarse como actualidad. Cuenta qué se está revisando: lo verá el público.",
    confirm: "Marcar en actualización",
  },
  cancelled: {
    button: "Cancelar la actividad",
    title: "Cancelar la actividad",
    description:
      "Seguirá en la agenda, rotulada como cancelada, hasta su fecha. Cuenta el motivo: lo verá el público.",
    confirm: "Cancelar la actividad",
    destructive: true,
  },
  finished: {
    button: "Marcar como finalizada",
    title: "Marcar como finalizada",
    description: "Sale de la agenda pública. Se conserva con su historial.",
    confirm: "Marcar como finalizada",
  },
  archived: {
    button: "Archivar",
    title: "Archivar",
    description: "Dejará de ser público. No se borra y se puede recuperar como borrador.",
    confirm: "Archivar",
    destructive: true,
  },
};

/** Tienen una nota interna para decir qué falta o por qué no se publica. */
export const withReviewNote: ContentType[] = [
  "publications",
  "incidents",
  "power",
  "works",
  "alerts",
  "events",
  "groups",
  "campaigns",
];

/** Quien verifica no «devuelve» ni «archiva» lo que está en revisión: pide cambios o rechaza. */
export function copyFor(
  type: ContentType,
  status: EditorialStatus,
  next: EditorialStatus,
  asksNote: boolean,
) {
  if (asksNote && next === "draft")
    return {
      button: "Pedir cambios",
      title: "Pedir cambios",
      description: "Vuelve a borrador con tu nota. Solo la ve el equipo.",
      confirm: "Pedir cambios",
    };
  if (asksNote && next === "archived")
    return {
      button: "Rechazar",
      title: "Rechazar",
      description: "No se publica. Se archiva con el motivo y se puede recuperar.",
      confirm: "Rechazar",
      destructive: true,
    };
  if (
    (type === "opportunities" || type === "schools") &&
    status === "in_review" &&
    next !== "approved"
  )
    return next === "draft"
      ? {
          button: "Pedir cambios",
          title: "Pedir cambios",
          description: "Vuelve a borrador. Dile a quien la escribió qué debe corregir.",
          confirm: "Pedir cambios",
        }
      : {
          button: "Rechazar",
          title: "Rechazar",
          description: "No se publica. Queda archivada y se puede recuperar.",
          confirm: "Rechazar",
          destructive: true,
        };
  if (type === "promotions" && next === "finished")
    return {
      button: "Finalizar ahora",
      title: "Finalizar la promoción",
      description: "Deja de verse en la web desde este momento. Se conserva con su historial.",
      confirm: "Finalizar",
    };
  if (type === "incidents" && status === "published" && next === "archived")
    return {
      button: "Cerrar incidencia",
      title: "Cerrar la incidencia",
      description:
        "Sale de la web ahora. Si quieres avisar de que ya se pasa, cambia antes el estado a «vía transitable».",
      confirm: "Cerrar incidencia",
    };
  if (
    next === "needs_update" &&
    [
      "institutions",
      "procedures",
      "businesses",
      "transport",
      "terminals",
      "opportunities",
      "schools",
    ].includes(type)
  )
    return {
      button: "Marcar como desactualizado",
      title: "Marcar como desactualizado",
      description: "Deja de verse en la web hasta que lo corrijas y lo vuelvas a publicar.",
      confirm: "Marcar como desactualizado",
    };
  if (status === "needs_update" && next === "published")
    return { ...transitionCopy.published, button: "Volver a mostrar como actual" };
  return transitionCopy[next];
}

/** Vive en `publications`: noticias, incidencias, cortes, obras y alertas. */
export const isPublication = (type: ContentType) =>
  ["publications", "incidents", "power", "works", "alerts"].includes(type);

/** Cambios de estado que esta persona puede hacer con este tipo de contenido. */
export function nextStatuses(
  type: ContentType,
  status: EditorialStatus,
  roles: readonly Role[],
  isAuthor: boolean,
) {
  return allowedTransitions(
    roles,
    status,
    isAuthor,
    ["events", "campaigns", "promotions"].includes(type),
    isPublication(type) ||
      [
        "campaigns",
        "facilities",
        "institutions",
        "procedures",
        "businesses",
        "transport",
        "terminals",
        "opportunities",
        "schools",
      ].includes(type),
    // Una promoción se finaliza; cancelar es de la agenda.
  ).filter((next) => type !== "promotions" || next !== "cancelled");
}
