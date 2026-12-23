// Agenda.
import { PanelError } from "../errors";
import { imageAlt } from "../image-details";
import { confirmationNames, eventTypeNames, mediaFields, placeField, sourceFields } from "./fields";
import type { ContentDefinition, Values } from "./types";

export const events = {
  path: "/panel/eventos",
  plural: "Eventos",
  singular: "evento",
  create: "Nuevo evento",
  titleColumn: "title",
  fields: [
    { name: "title", label: "Nombre", kind: "text", required: true, min: 5, max: 160 },
    {
      name: "summary",
      label: "Resumen",
      kind: "area",
      rows: 2,
      required: true,
      min: 10,
      max: 400,
    },
    { name: "description", label: "Descripción", kind: "area", rows: 6 },
    {
      section: "Tipo",
      name: "event_type",
      label: "Tipo de actividad",
      kind: "choice",
      required: true,
      options: eventTypeNames,
    },
    {
      name: "group_id",
      label: "Evento cultural al que pertenece",
      kind: "group",
      help: "Así esta fecha aparece en su ficha de Eventos. Cada fecha es una actividad aparte.",
    },
    { name: "category_id", label: "Categoría", kind: "category" },
    { name: "district_id", label: "Distrito", kind: "district" },
    {
      section: "Fecha y confirmación",
      name: "starts_at",
      label: "Empieza",
      kind: "datetime",
      required: true,
      help: "Hora de Perú.",
    },
    { name: "ends_at", label: "Termina", kind: "datetime", help: "Opcional. Hora de Perú." },
    {
      name: "confirmation",
      label: "Confirmación",
      kind: "choice",
      required: true,
      options: confirmationNames,
      help: "«Confirmada» solo si la fuente lo confirma para esta fecha.",
    },
    {
      name: "change_note",
      label: "Qué cambió",
      kind: "area",
      rows: 2,
      min: 5,
      max: 400,
      nullable: true,
      help: "Obligatorio si cambió o se canceló. Lo verá el público.",
    },
    {
      section: "Lugar y recorrido",
      name: "venue_name",
      label: "Lugar",
      kind: "text",
      max: 160,
    },
    placeField,
    { name: "start_point", label: "Punto de inicio", kind: "text", min: 3, max: 200 },
    {
      name: "route_stops",
      label: "Recorrido",
      kind: "lines",
      rows: 4,
      help: "Una calle o parada por línea, en orden.",
    },
    { name: "end_point", label: "Punto de llegada", kind: "text", min: 3, max: 200 },
    {
      section: "Coordenadas comprobadas",
      name: "start_latitude",
      label: "Latitud del inicio",
      kind: "number",
      min: -11,
      max: -8.3,
    },
    {
      name: "start_longitude",
      label: "Longitud del inicio",
      kind: "number",
      min: -77.4,
      max: -74.6,
    },
    { name: "end_latitude", label: "Latitud de la llegada", kind: "number", min: -11, max: -8.3 },
    {
      name: "end_longitude",
      label: "Longitud de la llegada",
      kind: "number",
      min: -77.4,
      max: -74.6,
    },
    {
      name: "route_path",
      label: "Trazado del recorrido",
      kind: "route",
      rows: 4,
      help: "Opcional. Un punto por línea: «-9.93062, -76.24223». Solo con un recorrido comprobado.",
    },
    { name: "location_source", label: "Fuente de la ubicación", kind: "text", min: 3, max: 200 },
    {
      name: "location_verified_on",
      label: "Ubicación comprobada el",
      kind: "date",
      help: "Con coordenadas, no se puede aprobar sin esta fecha. Sin coordenadas, sale «Ubicación pendiente de verificación».",
    },
    {
      section: "Organización y medios",
      name: "organizer",
      label: "Organiza",
      kind: "text",
      max: 160,
    },
    {
      name: "public_contact",
      label: "Contacto público",
      kind: "text",
      min: 5,
      max: 160,
      help: "Solo un contacto institucional o uno con autorización para publicarlo.",
    },
    ...mediaFields,
    ...sourceFields,
    { name: "verified_on", label: "Datos verificados el", kind: "date" },
  ],
} as const satisfies ContentDefinition;

export function completeEvents(values: Values, current?: Values): Values {
  const url = values["image_url"];
  if (url && !values["image_credit"])
    throw new PanelError("validation", "Escribe el autor de la imagen.");
  const kept = url && current?.["image_url"] === url ? current["image_alt"] : null;
  return { ...values, image_alt: url ? (kept ?? imageAlt(String(values["title"]))) : null };
}
