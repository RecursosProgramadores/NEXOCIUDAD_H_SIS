// Lugares, instituciones y turismo.
import { institutionNames } from "@/lib/city-content";
import { limaToday } from "@/lib/lima-time";
import { topicNames } from "@/lib/tourism";
import { PanelError } from "../errors";
import { sourceFields } from "./fields";
import type { ContentDefinition, Values } from "./types";

export const places = {
  path: "/panel/lugares",
  plural: "Lugares",
  singular: "lugar",
  create: "Nuevo lugar",
  titleColumn: "name",
  fields: [
    { name: "name", label: "Nombre", kind: "text", required: true, min: 2, max: 160 },
    {
      name: "place_type",
      label: "Tipo de lugar",
      kind: "choice",
      required: true,
      options: {
        health: "Salud",
        education: "Educación",
        culture: "Cultura",
        tourism: "Turismo",
        commerce: "Comercio",
        transport: "Transporte",
        public_space: "Espacio público",
        other: "Otro",
      },
    },
    { name: "description", label: "Descripción", kind: "area", rows: 5 },
    { name: "district_id", label: "Distrito", kind: "district", required: true },
    { name: "address", label: "Dirección", kind: "text", max: 200 },
    {
      name: "latitude",
      label: "Latitud",
      kind: "number",
      min: -90,
      max: 90,
      help: "Opcional, junto con la longitud. En Huánuco es cercana a -9.93.",
    },
    {
      name: "longitude",
      label: "Longitud",
      kind: "number",
      min: -180,
      max: 180,
      help: "En Huánuco es cercana a -76.24.",
    },
    ...sourceFields,
  ],
} as const satisfies ContentDefinition;

export const institutions = {
  path: "/panel/tramites/instituciones",
  plural: "Instituciones",
  singular: "institución",
  create: "Nueva institución",
  titleColumn: "name",
  fields: [
    { name: "name", label: "Nombre", kind: "text", required: true, min: 2, max: 160 },
    {
      name: "institution_type",
      label: "Tipo",
      kind: "choice",
      required: true,
      blank: true,
      options: { ...institutionNames, otro: "Otra" },
    },
    { name: "description", label: "Qué hace", kind: "area", rows: 3, max: 2000 },
    { name: "district_id", label: "Provincia y distrito", kind: "district", required: true },
    { name: "address", label: "Dirección", kind: "text", max: 200 },
    { name: "opening_hours", label: "Horario", kind: "text", max: 300 },
    {
      name: "phone",
      label: "Teléfono institucional",
      kind: "text",
      min: 3,
      max: 60,
      help: "Fijo o línea corta. No se admiten celulares.",
    },
    { name: "official_url", label: "Página oficial", kind: "url", required: true },
    {
      name: "verified_on",
      label: "Comprobada en la fuente el",
      kind: "date",
      help: "Sin esta fecha no se puede aprobar.",
    },
    {
      section: "Ubicación en el mapa",
      name: "latitude",
      label: "Latitud",
      kind: "number",
      min: -11,
      max: -8.3,
      help: "Solo si comprobaste el punto. Sin él, sale en la lista como «Ubicación pendiente de verificación».",
    },
    { name: "longitude", label: "Longitud", kind: "number", min: -77.4, max: -74.6 },
    {
      section: "Más datos (opcional)",
      collapsed: true,
      name: "services",
      label: "Servicios",
      kind: "lines",
      rows: 3,
      help: "Uno por línea.",
    },
    {
      name: "email",
      label: "Correo institucional",
      kind: "email",
      max: 254,
      help: "No se admiten Gmail, Hotmail ni otros correos personales.",
    },
    {
      name: "source_url",
      label: "Enlace de donde salen los datos",
      kind: "url",
      help: "Vacío: la página oficial.",
    },
    {
      name: "featured_position",
      label: "Orden en la página",
      kind: "number",
      min: 1,
      max: 99,
      help: "1 sale primero. Vacío: por orden alfabético.",
    },
    sourceFields[2]!,
  ],
} as const satisfies ContentDefinition;

export function completeInstitutions(values: Values, current?: Values): Values {
  const official = values["official_url"];
  // Si solo cambia la página oficial, la fuente que era igual la acompaña.
  const source = values["source_url"] ?? official;
  if (values["phone"] && !values["verified_on"])
    throw new PanelError(
      "validation",
      "Para guardar un teléfono hace falta la fecha en que lo comprobaste.",
    );
  const located = values["latitude"] !== null && values["longitude"] !== null;
  const moved =
    values["latitude"] !== current?.["latitude"] || values["longitude"] !== current?.["longitude"];
  const today = limaToday();
  return {
    ...values,
    place_type: "institution",
    source_url: source,
    practical_source_url: values["opening_hours"] ? source : null,
    practical_checked_on: values["opening_hours"] ? (values["verified_on"] ?? today) : null,
    location_source: located
      ? (!moved && current?.["location_source"]) || "Punto comprobado por el equipo de NexoCiudad"
      : null,
    location_verified_on: located
      ? (!moved && current?.["location_verified_on"]) || (values["verified_on"] ?? today)
      : null,
  };
}

export const tourism = {
  path: "/panel/turismo",
  plural: "Turismo",
  singular: "ficha turística",
  create: "Nueva ficha turística",
  titleColumn: "name",
  fields: [
    { name: "name", label: "Nombre", kind: "text", required: true, min: 2, max: 160 },
    {
      name: "summary",
      label: "Resumen de una línea",
      kind: "area",
      rows: 2,
      required: true,
      min: 10,
      max: 300,
    },
    {
      name: "description",
      label: "Descripción",
      kind: "area",
      rows: 6,
      help: "Texto propio. No copies el de otras webs.",
    },
    { name: "topics", label: "Categorías", kind: "topics", required: true, options: topicNames },
    {
      name: "place_type",
      label: "Tipo de lugar",
      kind: "choice",
      required: true,
      options: { tourism: "Turismo", culture: "Cultura", public_space: "Espacio público" },
    },
    {
      name: "featured_position",
      label: "Orden en destacados",
      kind: "number",
      min: 1,
      max: 99,
      step: 1,
      help: "Opcional. 1 sale primero. Vacío: no se destaca.",
    },
    {
      section: "Ubicación",
      name: "district_id",
      label: "Provincia y distrito",
      kind: "district",
      required: true,
    },
    { name: "locality", label: "Centro poblado o comunidad", kind: "text", max: 160 },
    { name: "address", label: "Dirección", kind: "text", max: 200 },
    { name: "latitude", label: "Latitud", kind: "number", min: -90, max: 90 },
    { name: "longitude", label: "Longitud", kind: "number", min: -180, max: 180 },
    { name: "location_source", label: "Fuente de la ubicación", kind: "text", min: 3, max: 200 },
    {
      name: "location_verified_on",
      label: "Ubicación comprobada el",
      kind: "date",
      help: "Sin esta fecha, la web muestra «Ubicación pendiente» y no la sitúa en el mapa.",
    },
    {
      section: "Para la visita",
      name: "how_to_get_there",
      label: "Cómo llegar",
      kind: "area",
      rows: 3,
      max: 1500,
      nullable: true,
    },
    {
      name: "safety_notes",
      label: "Recomendaciones de seguridad",
      kind: "area",
      rows: 3,
      max: 1500,
      nullable: true,
    },
    { name: "opening_hours", label: "Horario", kind: "text", max: 300 },
    { name: "fees", label: "Tarifa", kind: "text", max: 300 },
    { name: "visit_duration", label: "Tiempo de visita", kind: "text", max: 200 },
    { name: "difficulty", label: "Dificultad o accesibilidad", kind: "text", max: 300 },
    { name: "best_season", label: "Mejor temporada", kind: "text", max: 300 },
    {
      name: "practical_source_url",
      label: "Fuente de estos datos",
      kind: "url",
      help: "Obligatoria si indicas horario, tarifa, tiempo, dificultad o temporada.",
    },
    { name: "practical_checked_on", label: "Consultados el", kind: "date" },
    { section: "Verificación", name: "official_url", label: "Enlace oficial", kind: "url" },
    { name: "source_id", label: "Fuente principal", kind: "source" },
    {
      name: "source_url",
      label: "Enlace de la fuente principal",
      kind: "url",
      help: "Hace falta una fuente registrada o un enlace para poder aprobar.",
    },
    {
      name: "verified_on",
      label: "Ficha verificada el",
      kind: "date",
      help: "Hace falta para aprobarla. Es la fecha que verá el público.",
    },
    { name: "is_demo", label: "Es contenido de prueba. No se podrá publicar.", kind: "check" },
  ],
} as const satisfies ContentDefinition;
