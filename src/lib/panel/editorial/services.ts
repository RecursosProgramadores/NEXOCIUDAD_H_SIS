// Servicios y trámites.
import { modalityNames, procedureTopics } from "@/lib/procedures";
import { placeField, sourceFields } from "./fields";
import type { ContentDefinition, Values } from "./types";

export const services = {
  path: "/panel/servicios",
  plural: "Servicios",
  singular: "servicio",
  create: "Nuevo servicio",
  titleColumn: "name",
  fields: [
    { name: "name", label: "Nombre", kind: "text", required: true, min: 3, max: 160 },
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
      name: "requirements",
      label: "Requisitos",
      kind: "lines",
      rows: 4,
      help: "Uno por línea.",
    },
    { name: "schedule", label: "Horario", kind: "text", max: 200 },
    { name: "cost", label: "Costo", kind: "text", max: 200 },
    { name: "phone", label: "Teléfono", kind: "text", max: 40 },
    {
      name: "verified_on",
      label: "Teléfono comprobado el",
      kind: "date",
      help: "Sin esta fecha y el enlace de la fuente, un teléfono no se puede publicar.",
    },
    {
      name: "coverage",
      label: "Cobertura",
      kind: "text",
      min: 3,
      max: 200,
      nullable: true,
      help: "Ej. distrito de Amarilis.",
    },
    { name: "email", label: "Correo", kind: "email", max: 254 },
    { name: "website_url", label: "Sitio web", kind: "url" },
    placeField,
    { name: "category_id", label: "Categoría", kind: "category", required: true },
    { name: "district_id", label: "Distrito", kind: "district" },
    ...sourceFields,
  ],
} as const satisfies ContentDefinition;

export const procedures = {
  path: "/panel/tramites",
  plural: "Trámites",
  singular: "trámite",
  create: "Nuevo trámite",
  titleColumn: "name",
  fields: [
    { name: "name", label: "Nombre", kind: "text", required: true, min: 3, max: 160 },
    {
      name: "place_id",
      label: "Institución",
      kind: "place",
      required: true,
      help: "¿No está? Créala antes en la pestaña Instituciones.",
    },
    {
      name: "procedure_topic",
      label: "Categoría",
      kind: "choice",
      required: true,
      blank: true,
      options: procedureTopics,
    },
    {
      name: "summary",
      label: "Para qué sirve",
      kind: "area",
      rows: 2,
      required: true,
      min: 10,
      max: 400,
    },
    {
      name: "website_url",
      label: "Página oficial del trámite",
      kind: "url",
      required: true,
      help: "De aquí salen los datos. Lo que no diga, déjalo vacío: la web lo avisa.",
    },
    {
      name: "requirements",
      label: "Requisitos y documentos",
      kind: "lines",
      rows: 4,
      help: "Uno por línea.",
    },
    { name: "steps", label: "Pasos", kind: "lines", rows: 4, help: "Uno por línea, en orden." },
    { name: "modality", label: "Modalidad", kind: "choice", options: modalityNames },
    { name: "cost", label: "Costo", kind: "text", max: 200 },
    {
      name: "verified_on",
      label: "Comprobado en la página oficial el",
      kind: "date",
      help: "Sin esta fecha no se puede aprobar.",
    },
    {
      section: "Más datos, si la fuente los da",
      collapsed: true,
      name: "audience",
      label: "Quién puede solicitarlo",
      kind: "text",
      min: 3,
      max: 300,
    },
    { name: "duration", label: "Tiempo estimado", kind: "text", min: 3, max: 200 },
    sourceFields[2]!,
  ],
} as const satisfies ContentDefinition;

export function completeProcedures(values: Values, current?: Values): Values {
  const page = values["website_url"];
  const kept = page === current?.["website_url"] ? current?.["source_url"] : null;
  return { ...values, source_url: kept ?? page };
}
