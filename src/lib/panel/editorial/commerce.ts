// Comercios y sus promociones.
import { businessModes, businessTypes, promotionLabels, verifiedViaNames } from "@/lib/commerce";
import { limaToday } from "@/lib/lima-time";
import { PanelError } from "../errors";
import { noSuperlatives } from "./checks";
import { sourceFields } from "./fields";
import type { ContentDefinition, Values } from "./types";

export const businesses = {
  path: "/panel/comercio",
  plural: "Comercio",
  singular: "negocio",
  create: "Nuevo negocio",
  titleColumn: "name",
  fields: [
    { name: "name", label: "Nombre", kind: "text", required: true, min: 2, max: 120 },
    {
      name: "business_type",
      label: "Categoría",
      kind: "choice",
      required: true,
      blank: true,
      options: businessTypes,
    },
    {
      name: "business_mode",
      label: "Cómo atiende",
      kind: "choice",
      required: true,
      options: businessModes,
    },
    {
      name: "summary",
      label: "Descripción breve",
      kind: "area",
      rows: 2,
      required: true,
      min: 10,
      max: 300,
      help: "Qué vende o qué servicio da. Sin «el mejor» ni «número uno».",
    },
    { name: "district_id", label: "Provincia y distrito", kind: "district", required: true },
    { name: "address", label: "Dirección", kind: "text", max: 200 },
    { name: "phone", label: "Teléfono del negocio", kind: "text", min: 6, max: 60 },
    { name: "whatsapp", label: "WhatsApp", kind: "text", min: 9, max: 20 },
    { name: "opening_hours", label: "Horario", kind: "text", max: 300 },
    {
      name: "social_url",
      label: "Red social",
      kind: "url",
      max: 300,
      help: "Debe empezar por https://",
    },
    { name: "official_url", label: "Página web", kind: "url" },
    {
      section: "Verificación",
      name: "verified_via",
      label: "Cómo se comprobó",
      kind: "choice",
      options: verifiedViaNames,
      help: "Lo verá el público. Sin esto y la fecha no se puede aprobar.",
    },
    { name: "verified_on", label: "Comprobado el", kind: "date" },
    {
      section: "Ubicación en el mapa",
      name: "latitude",
      label: "Latitud",
      kind: "number",
      min: -11,
      max: -8.3,
      help: "Solo si comprobaste el punto. Sin él no sale en el mapa.",
    },
    { name: "longitude", label: "Longitud", kind: "number", min: -77.4, max: -74.6 },
    sourceFields[2]!,
  ],
} as const satisfies ContentDefinition;

export function completeBusinesses(values: Values, current?: Values): Values {
  noSuperlatives(values["summary"]);
  if (values["business_mode"] === "local" && !values["address"])
    throw new PanelError("validation", "Un negocio con local necesita su dirección.");
  const located = values["latitude"] !== null && values["longitude"] !== null;
  const moved =
    values["latitude"] !== current?.["latitude"] || values["longitude"] !== current?.["longitude"];
  const today = limaToday();
  return {
    ...values,
    place_type: "commerce",
    source_url: values["official_url"] ?? values["social_url"],
    location_source: located
      ? (!moved && current?.["location_source"]) || "Punto comprobado por el equipo de NexoCiudad"
      : null,
    location_verified_on: located
      ? (!moved && current?.["location_verified_on"]) || (values["verified_on"] ?? today)
      : null,
  };
}

export const promotions = {
  path: "/panel/comercio/promociones",
  plural: "Destacados y campañas",
  singular: "promoción",
  create: "Nueva promoción",
  titleColumn: "title",
  fields: [
    { name: "place_id", label: "Negocio", kind: "place", required: true },
    {
      name: "title",
      label: "Nombre interno",
      kind: "text",
      required: true,
      min: 3,
      max: 120,
      help: "Solo lo ve el equipo.",
    },
    {
      name: "tier",
      label: "Modalidad",
      kind: "choice",
      required: true,
      options: { featured: "Perfil destacado", campaign: "Campaña temporal con oferta" },
    },
    {
      name: "label",
      label: "Etiqueta visible",
      kind: "choice",
      required: true,
      options: promotionLabels,
    },
    { name: "starts_on", label: "Empieza", kind: "date", required: true },
    {
      name: "ends_on",
      label: "Termina",
      kind: "date",
      required: true,
      help: "Ese día es el último. Después deja de verse sola.",
    },
    {
      name: "offer",
      label: "Oferta",
      kind: "area",
      rows: 2,
      min: 10,
      max: 300,
      nullable: true,
      help: "Obligatoria en una campaña.",
    },
    {
      name: "details",
      label: "Descripción ampliada",
      kind: "area",
      rows: 4,
      min: 10,
      max: 1200,
      nullable: true,
    },
    { name: "on_home", label: "Mostrar también en el inicio", kind: "check" },
    {
      name: "position",
      label: "Orden",
      kind: "number",
      min: 1,
      max: 99,
      help: "1 sale primero. En el inicio caben 4: si hay más, rotan cada día.",
    },
    { name: "is_demo", label: "Es una prueba. No se podrá publicar.", kind: "check" },
  ],
} as const satisfies ContentDefinition;

export function completePromotions(values: Values): Values {
  noSuperlatives(values["offer"], values["details"]);
  if (values["tier"] === "campaign" && !values["offer"])
    throw new PanelError("validation", "Escribe la oferta de la campaña.");
  if (String(values["ends_on"]) < String(values["starts_on"]))
    throw new PanelError("validation", "La fecha de fin debe ser igual o posterior al inicio.");
  return values;
}
