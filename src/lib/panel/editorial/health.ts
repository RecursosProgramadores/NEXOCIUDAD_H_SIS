// Salud: campañas y establecimientos.
import { facilityNames } from "@/lib/city-content";
import { campaignThemes } from "@/lib/health";
import { limaToday } from "@/lib/lima-time";
import { PanelError } from "../errors";
import { imageAlt } from "../image-details";
import { sourceFields } from "./fields";
import type { ContentDefinition, Values } from "./types";

export const campaigns = {
  path: "/panel/salud/campanas",
  plural: "Campañas de salud",
  singular: "campaña",
  create: "Nueva campaña",
  titleColumn: "title",
  fields: [
    { name: "title", label: "Título", kind: "text", required: true, min: 5, max: 160 },
    {
      name: "organizer",
      label: "Institución responsable",
      kind: "text",
      required: true,
      min: 3,
      max: 160,
    },
    {
      name: "health_theme",
      label: "Tema",
      kind: "choice",
      required: true,
      options: campaignThemes,
    },
    { name: "district_id", label: "Distrito", kind: "district" },
    { name: "venue_name", label: "Lugar", kind: "text", max: 160 },
    {
      name: "starts_at",
      label: "Empieza",
      kind: "datetime",
      required: true,
      help: "Hora de Perú.",
    },
    {
      name: "ends_at",
      label: "Termina",
      kind: "datetime",
      help: "Al pasar esta hora sale de la web. Vacío: dura un día.",
    },
    {
      name: "summary",
      label: "Descripción",
      kind: "area",
      rows: 3,
      required: true,
      min: 10,
      max: 400,
      help: "Sin datos médicos de personas. Lo que la fuente no diga, no lo pongas.",
    },
    { name: "source_url", label: "Enlace oficial", kind: "url", required: true },
    {
      name: "public_contact",
      label: "Teléfono institucional",
      kind: "text",
      min: 5,
      max: 60,
      help: "Ejemplo: (062) 512400 o Línea 113. No se admiten celulares ni correos.",
    },
    {
      name: "image_url",
      label: "Imagen o afiche",
      kind: "image",
    },
    {
      name: "image_credit",
      label: "Autor de la imagen",
      kind: "text",
      min: 2,
      max: 200,
      help: "Vacío: se pone la institución responsable.",
    },
    {
      section: "Más datos, si la fuente los da",
      collapsed: true,
      name: "schedule_note",
      label: "Horario",
      kind: "text",
      min: 3,
      max: 200,
    },
    { name: "audience", label: "Quién puede participar", kind: "text", min: 3, max: 300 },
    {
      name: "requirements",
      label: "Requisitos",
      kind: "area",
      rows: 2,
      min: 3,
      max: 600,
      nullable: true,
    },
    {
      name: "place_id",
      label: "Lugar registrado",
      kind: "place",
      help: "Opcional. Lo sitúa en el mapa.",
    },
    {
      section: "Comprobación",
      name: "verified_on",
      label: "Comprobada en la fuente el",
      kind: "date",
      help: "Sin esta fecha no se puede aprobar.",
    },
    sourceFields[2]!,
  ],
} as const satisfies ContentDefinition;

export function completeCampaigns(values: Values, current?: Values): Values {
  const image = values["image_url"];
  const cancelled = ["changed", "cancelled"].includes(String(current?.["confirmation"]));
  return {
    ...values,
    event_type: "salud",
    image_alt: image ? imageAlt(String(values["title"])) : null,
    image_credit: image ? (values["image_credit"] ?? values["organizer"]) : null,
    // La fecha solo se da por confirmada si alguien la comprobó en la fuente.
    ...(cancelled
      ? {}
      : { confirmation: values["verified_on"] ? "confirmed" : "pending_confirmation" }),
  };
}

export const facilities = {
  path: "/panel/salud/centros",
  plural: "Establecimientos de salud",
  singular: "establecimiento",
  create: "Nuevo establecimiento",
  titleColumn: "name",
  fields: [
    { name: "name", label: "Nombre", kind: "text", required: true, min: 2, max: 160 },
    {
      name: "facility_type",
      label: "Tipo",
      kind: "choice",
      required: true,
      options: facilityNames,
    },
    {
      name: "facility_category",
      label: "Categoría",
      kind: "choice",
      options: Object.fromEntries(
        ["I-1", "I-2", "I-3", "I-4", "II-1", "II-2", "II-E", "III-1", "III-2", "III-E"].map(
          (code) => [code, code],
        ),
      ),
    },
    { name: "operator", label: "Institución", kind: "text", min: 3, max: 120 },
    { name: "district_id", label: "Provincia y distrito", kind: "district", required: true },
    { name: "address", label: "Dirección", kind: "text", max: 200 },
    { name: "opening_hours", label: "Horario", kind: "text", max: 300 },
    {
      name: "services",
      label: "Servicios generales",
      kind: "lines",
      rows: 3,
      help: "Uno por línea, solo los que diga la fuente.",
    },
    {
      name: "phone",
      label: "Teléfono institucional",
      kind: "text",
      min: 3,
      max: 60,
      help: "Fijo o línea corta. No se admiten celulares. Necesita la página oficial.",
    },
    { name: "official_url", label: "Página oficial", kind: "url" },
    { name: "latitude", label: "Latitud", kind: "number", min: -11, max: -8.3 },
    { name: "longitude", label: "Longitud", kind: "number", min: -77.4, max: -74.6 },
    {
      section: "Comprobación",
      name: "source_url",
      label: "Enlace de la fuente",
      kind: "url",
      required: true,
    },
    {
      name: "verified_on",
      label: "Comprobado en la fuente el",
      kind: "date",
      help: "Sin esta fecha no se puede aprobar.",
    },
    sourceFields[2]!,
  ],
} as const satisfies ContentDefinition;

export function completeFacilities(values: Values, current?: Values): Values {
  if (values["phone"] && !(values["official_url"] && values["verified_on"]))
    throw new PanelError(
      "validation",
      "Para publicar un teléfono hacen falta la página oficial y la fecha de comprobación.",
    );
  const located = values["latitude"] !== null && values["longitude"] !== null;
  return {
    ...values,
    place_type: "health",
    practical_source_url: values["opening_hours"] ? values["source_url"] : null,
    practical_checked_on: values["opening_hours"] ? (values["verified_on"] ?? limaToday()) : null,
    location_source: located ? (current?.["location_source"] ?? "Fuente oficial enlazada") : null,
    location_verified_on: located ? values["verified_on"] : null,
  };
}
