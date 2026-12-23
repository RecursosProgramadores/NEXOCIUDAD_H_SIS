// Educación: oportunidades e instituciones.
import { educationLevels, educationModalities, educationTypes, schoolKinds } from "@/lib/education";
import { limaToday } from "@/lib/lima-time";
import { PanelError } from "../errors";
import { placed } from "./checks";
import { sourceFields } from "./fields";
import type { ContentDefinition, Values } from "./types";

export const opportunities = {
  path: "/panel/educacion",
  plural: "Oportunidades educativas",
  singular: "oportunidad",
  create: "Nueva oportunidad",
  titleColumn: "name",
  fields: [
    { name: "name", label: "Título", kind: "text", required: true, min: 3, max: 160 },
    {
      name: "education_type",
      label: "Tipo",
      kind: "choice",
      required: true,
      blank: true,
      options: educationTypes,
    },
    {
      name: "operator",
      label: "Institución responsable",
      kind: "text",
      required: true,
      min: 3,
      max: 160,
    },
    {
      name: "source_url",
      label: "Enlace oficial",
      kind: "url",
      required: true,
      help: "La página de la institución. No uses blogs, copias ni redes sin verificar.",
    },
    {
      name: "summary",
      label: "Resumen",
      kind: "area",
      rows: 3,
      required: true,
      min: 10,
      max: 400,
      help: "Con tus palabras. No copies el artículo.",
    },
    {
      name: "audience",
      label: "A quién va dirigida",
      kind: "text",
      required: true,
      min: 3,
      max: 300,
    },
    {
      name: "education_level",
      label: "Nivel educativo",
      kind: "choice",
      required: true,
      blank: true,
      options: educationLevels,
    },
    {
      name: "opens_at",
      label: "Inicio",
      kind: "datetime",
      help: "Si la fuente no lo dice, déjalo vacío.",
    },
    {
      name: "closes_at",
      label: "Cierre",
      kind: "datetime",
      help: "Hora de Perú. Sin esta fecha sale como «Por confirmar».",
    },
    {
      name: "verified_on",
      label: "Comprobado en la fuente el",
      kind: "date",
      help: "Hace falta para aprobarla.",
    },
    {
      section: "Más datos, si la fuente los da",
      collapsed: true,
      name: "requirements",
      label: "Requisitos",
      kind: "lines",
      rows: 4,
      help: "Uno por línea.",
    },
    {
      name: "schedule",
      label: "Otras fechas",
      kind: "text",
      max: 300,
      help: "Examen, resultados o clases.",
    },
    { name: "modality", label: "Modalidad", kind: "choice", options: educationModalities },
    {
      name: "district_id",
      label: "Distrito",
      kind: "district",
      empty: "No es de un solo distrito",
    },
    {
      name: "coverage",
      label: "Alcance",
      kind: "text",
      min: 3,
      max: 200,
      help: "Ej. Provincia de Leoncio Prado, Región Huánuco o Nacional.",
    },
    { name: "venue", label: "Lugar", kind: "text", min: 3, max: 200 },
    {
      name: "cost",
      label: "Costo",
      kind: "text",
      max: 200,
      help: "Solo si está confirmado en la fuente oficial.",
    },
    {
      name: "website_url",
      label: "Enlace de inscripción, si es otro",
      kind: "url",
    },
    {
      name: "place_id",
      label: "Ficha de la institución",
      kind: "place",
      help: "Opcional. La enlaza con su ficha en el directorio.",
    },
    sourceFields[0]!,
    sourceFields[2]!,
  ],
} as const satisfies ContentDefinition;

export function completeOpportunities(values: Values): Values {
  const [opens, closes] = [values["opens_at"], values["closes_at"]];
  if (opens && closes && String(closes) <= String(opens))
    throw new PanelError("validation", "El cierre debe ser posterior al inicio.");
  return values;
}

export const schools = {
  path: "/panel/educacion/instituciones",
  plural: "Instituciones educativas",
  singular: "institución educativa",
  create: "Nueva institución",
  titleColumn: "name",
  fields: [
    { name: "name", label: "Nombre", kind: "text", required: true, min: 2, max: 160 },
    {
      name: "education_kind",
      label: "Tipo",
      kind: "choice",
      required: true,
      blank: true,
      options: schoolKinds,
    },
    { name: "district_id", label: "Provincia y distrito", kind: "district", required: true },
    { name: "address", label: "Dirección", kind: "text", max: 200 },
    { name: "official_url", label: "Página oficial", kind: "url", required: true },
    {
      name: "phone",
      label: "Teléfono institucional",
      kind: "text",
      min: 3,
      max: 60,
      help: "No uses celulares personales.",
    },
    {
      name: "verified_on",
      label: "Verificado el",
      kind: "date",
      help: "Hace falta para aprobarla.",
    },
    {
      section: "Más datos (opcional)",
      collapsed: true,
      name: "summary",
      label: "Descripción corta",
      kind: "area",
      rows: 2,
      min: 10,
      max: 300,
      nullable: true,
    },
    { name: "opening_hours", label: "Horario", kind: "text", max: 300 },
    {
      name: "source_url",
      label: "Fuente, si no es la página oficial",
      kind: "url",
    },
    {
      name: "latitude",
      label: "Latitud",
      kind: "number",
      min: -11,
      max: -8.3,
      help: "Solo si comprobaste el punto. Sin él sale «Ubicación no disponible».",
    },
    { name: "longitude", label: "Longitud", kind: "number", min: -77.4, max: -74.6 },
    sourceFields[2]!,
  ],
} as const satisfies ContentDefinition;

export function completeSchools(values: Values, current?: Values): Values {
  const source = values["source_url"] ?? values["official_url"];
  if (values["phone"] && !values["verified_on"])
    throw new PanelError(
      "validation",
      "Para guardar un teléfono hace falta la fecha en que lo comprobaste.",
    );
  return {
    ...values,
    place_type: "education",
    source_url: source,
    practical_source_url: values["opening_hours"] ? source : null,
    practical_checked_on: values["opening_hours"] ? (values["verified_on"] ?? limaToday()) : null,
    ...placed(values, current),
  };
}
