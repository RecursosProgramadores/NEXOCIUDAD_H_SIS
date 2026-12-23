// Fichas culturales: cuadrillas y grupos.
import { limaToday } from "@/lib/lima-time";
import { PanelError } from "../errors";
import type { ContentDefinition, Values } from "./types";

export const groups = {
  path: "/panel/cuadrillas",
  plural: "Eventos culturales",
  singular: "evento cultural",
  create: "Nuevo evento cultural",
  titleColumn: "name",
  fields: [
    { name: "name", label: "Título", kind: "text", required: true, min: 3, max: 120 },
    {
      name: "group_type",
      label: "Categoría cultural",
      kind: "choice",
      required: true,
      options: {
        festividad: "Festividad",
        cuadrilla: "Cuadrilla",
        danza: "Danza",
        feria: "Feria",
        concierto: "Concierto",
        exposicion: "Exposición",
        tradicion: "Tradición",
        historia: "Historia cultural",
        organizacion: "Organización local",
        banda: "Banda",
        otro: "Otro",
      },
    },
    {
      name: "summary",
      label: "Resumen",
      kind: "area",
      rows: 2,
      required: true,
      min: 10,
      max: 400,
    },
    {
      name: "history",
      label: "Historia o contexto cultural",
      kind: "area",
      rows: 8,
      max: 5000,
      help: "Solo lo que diga una fuente comprobada. Separa los párrafos con una línea en blanco.",
    },
    { name: "district_id", label: "Distrito", kind: "district" },
    { name: "neighborhood", label: "Barrio o comunidad", kind: "text", min: 2, max: 120 },
    {
      name: "source_url",
      label: "Enlace de la fuente",
      kind: "url",
      help: "De dónde salen estos datos. Hace falta para aprobar.",
    },
    {
      name: "confirmation",
      label: "¿La organización lo confirmó?",
      kind: "choice",
      required: true,
      options: {
        pending_confirmation: "Por confirmar",
        confirmed: "Confirmado",
        changed: "Modificado",
        cancelled: "Cancelado",
        finished: "Finalizado",
      },
    },
    {
      section: "Más datos (opcional)",
      collapsed: true,
      name: "is_negritos",
      label: "Es de la «Ruta de los Negritos de Huánuco»",
      kind: "check",
    },
    { name: "is_christmas", label: "Es de «Navidad en Huánuco»", kind: "check" },
    {
      name: "social_urls",
      label: "Redes sociales oficiales",
      kind: "lines",
      rows: 2,
      help: "Un enlace https por línea, hasta 6.",
    },
    {
      name: "public_contact",
      label: "Contacto público",
      kind: "text",
      min: 5,
      max: 160,
      help: "Solo con autorización para publicarlo.",
    },
    {
      name: "featured_position",
      label: "Destacar en la web (posición 1 a 12)",
      kind: "number",
      min: 1,
      max: 12,
    },
    {
      name: "change_note",
      label: "Qué cambió o por qué se canceló",
      kind: "area",
      rows: 2,
      min: 5,
      max: 400,
      nullable: true,
      help: "Solo si está modificado o cancelado. Lo verá el público.",
    },
    {
      name: "is_demo",
      label: "Es contenido de prueba. No se podrá publicar.",
      kind: "check",
    },
  ],
} as const satisfies ContentDefinition;

export function completeGroups(values: Values, current?: Values): Values {
  if (["changed", "cancelled"].includes(String(values["confirmation"])) && !values["change_note"])
    throw new PanelError("validation", "En «Más datos», escribe qué cambió o por qué se canceló.");
  const url = values["source_url"];
  const before = current?.["source_url"] ?? null;
  if (url === before && (!url || current?.["consulted_on"])) return values;
  return {
    ...values,
    consulted_on: url ? limaToday() : null,
    // La fuente registrada era la del enlace anterior.
    ...(before && url !== before ? { source_id: null } : {}),
  };
}
