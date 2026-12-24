// Tránsito: incidencias, transporte y terminales.
import { limaToday } from "@/lib/lima-time";
import { incidentTypes, terminalKinds, transportTypes } from "@/lib/traffic";
import { PanelError } from "../errors";
import { placed } from "./checks";
import { sourceFields } from "./fields";
import type { ContentDefinition, Values } from "./types";

export const incidents = {
  path: "/panel/transito",
  plural: "Incidencias viales",
  singular: "incidencia",
  create: "Nueva incidencia",
  titleColumn: "title",
  fields: [
    {
      name: "incident_type",
      label: "Qué ocurre",
      kind: "choice",
      required: true,
      blank: true,
      options: incidentTypes,
    },
    {
      name: "road_state",
      label: "¿Se puede pasar?",
      kind: "choice",
      options: {
        interrumpida: "No, vía interrumpida",
        restringida: "Sí, con restricción",
        normal: "Sí, vía transitable",
      },
    },
    {
      name: "road_scope",
      label: "Clase de vía",
      kind: "choice",
      options: {
        urbana: "Calle de la ciudad",
        departamental: "Vía departamental o vecinal",
        nacional: "Ruta nacional (PE)",
      },
    },
    {
      name: "road_name",
      label: "Vía o calle",
      kind: "text",
      min: 3,
      max: 200,
      help: "Con su código y tramo si la fuente lo da. Ej. PE-5N, sector San Isidro.",
    },
    { name: "district_id", label: "Distrito", kind: "district", empty: "La fuente no lo dice" },
    {
      name: "title",
      label: "Título",
      kind: "text",
      required: true,
      min: 5,
      max: 160,
    },
    {
      name: "summary",
      label: "Qué dice la fuente",
      kind: "area",
      rows: 3,
      required: true,
      min: 10,
      max: 400,
      help: "Con tus palabras y sin nombres ni placas.",
    },
    { name: "cause", label: "Causa", kind: "text", min: 3, max: 200 },
    {
      name: "detour",
      label: "Desvío o ruta alterna",
      kind: "area",
      rows: 2,
      min: 5,
      max: 600,
      nullable: true,
      help: "Solo si la fuente la indica. Obligatoria en un desvío o ruta alterna.",
    },
    { name: "occurred_at", label: "Desde", kind: "datetime", help: "Hora de Perú." },
    {
      name: "expires_at",
      label: "Vigente hasta",
      kind: "datetime",
      help: "A esa hora sale sola de la web. Si sigue igual, amplía la fecha.",
    },
    {
      name: "source_url",
      label: "Enlace de la fuente",
      kind: "url",
      required: true,
      help: "Comunicado oficial o medio que lo cita. No uses capturas ni cadenas.",
    },
    {
      name: "verified_on",
      label: "Fuente revisada el",
      kind: "date",
      help: "Hace falta para aprobarla.",
    },
    {
      section: "Punto y trazado en el mapa (opcional)",
      collapsed: true,
      name: "latitude",
      label: "Latitud",
      kind: "number",
      min: -11,
      max: -8.3,
      help: "Solo si comprobaste el punto. Sin él sale en la lista, no en el mapa.",
    },
    { name: "longitude", label: "Longitud", kind: "number", min: -77.4, max: -74.6 },
    {
      name: "route_path",
      label: "Trazado del tramo o desvío",
      kind: "route",
      rows: 4,
      help: "Un punto por línea: latitud, longitud. Necesita también el punto de arriba.",
    },
    sourceFields[2]!,
  ],
} as const satisfies ContentDefinition;

export function completeIncidents(values: Values, current?: Values): Values {
  const kind = String(values["incident_type"]);
  const advice = kind === "recomendacion";
  if (!advice) {
    const missing = Object.entries({
      road_state: "si se puede pasar",
      road_scope: "la clase de vía",
      road_name: "la vía",
      occurred_at: "desde cuándo",
      expires_at: "hasta cuándo",
    }).flatMap(([name, label]) => (values[name] ? [] : [label]));
    if (missing.length) throw new PanelError("validation", `Falta indicar ${missing.join(", ")}.`);
    if (String(values["expires_at"]) <= String(values["occurred_at"]))
      throw new PanelError("validation", "«Vigente hasta» debe ser posterior a «Desde».");
  }
  if (["desvio", "ruta-alterna"].includes(kind) && !values["detour"])
    throw new PanelError("validation", "Explica por dónde ir en «Desvío o ruta alterna».");
  if (values["route_path"] && values["latitude"] === null)
    throw new PanelError("validation", "El trazado necesita también un punto comprobado.");
  return { ...values, kind: advice ? "guide" : "editorial", ...placed(values, current) };
}

export const transport = {
  path: "/panel/transito/transporte",
  plural: "Transporte público",
  singular: "ruta de transporte",
  create: "Nueva ruta",
  titleColumn: "name",
  fields: [
    { name: "name", label: "Nombre de la ruta", kind: "text", required: true, min: 3, max: 160 },
    {
      name: "transport_type",
      label: "Tipo de vehículo",
      kind: "choice",
      required: true,
      blank: true,
      options: transportTypes,
    },
    {
      name: "operator",
      label: "Empresa o asociación",
      kind: "text",
      required: true,
      min: 3,
      max: 160,
    },
    { name: "origin", label: "Sale de", kind: "text", required: true, min: 2, max: 160 },
    { name: "destination", label: "Llega a", kind: "text", required: true, min: 2, max: 160 },
    {
      name: "stops",
      label: "Paraderos conocidos",
      kind: "lines",
      rows: 4,
      help: "Uno por línea, en orden.",
    },
    { name: "schedule", label: "Horario", kind: "text", max: 200 },
    {
      name: "cost",
      label: "Tarifa",
      kind: "text",
      max: 200,
      help: "Solo si la confirmó la empresa o la autoridad.",
    },
    {
      name: "authorization_ref",
      label: "Autorización",
      kind: "text",
      min: 3,
      max: 200,
      help: "Número de resolución o entidad que la autorizó.",
    },
    { name: "source_url", label: "Enlace de la fuente", kind: "url", required: true },
    {
      name: "verified_on",
      label: "Verificado el",
      kind: "date",
      help: "Hace falta para aprobarla.",
    },
    sourceFields[2]!,
  ],
} as const satisfies ContentDefinition;

export function completeTransport(values: Values): Values {
  return {
    ...values,
    summary: `${transportTypes[String(values["transport_type"])]} entre ${String(values["origin"])} y ${String(values["destination"])}.`,
  };
}

export const terminals = {
  path: "/panel/transito/terminales",
  plural: "Terminales y paraderos",
  singular: "terminal o paradero",
  create: "Nuevo terminal",
  titleColumn: "name",
  fields: [
    { name: "name", label: "Nombre", kind: "text", required: true, min: 2, max: 160 },
    {
      name: "transport_kind",
      label: "Tipo",
      kind: "choice",
      required: true,
      blank: true,
      options: terminalKinds,
    },
    { name: "district_id", label: "Distrito", kind: "district", required: true },
    { name: "address", label: "Dirección", kind: "text", required: true, max: 200 },
    { name: "operator", label: "Quién lo administra", kind: "text", max: 200 },
    { name: "opening_hours", label: "Horario", kind: "text", max: 300 },
    {
      name: "phone",
      label: "Teléfono institucional",
      kind: "text",
      min: 3,
      max: 60,
      help: "Necesita la página oficial y la fecha de comprobación.",
    },
    { name: "official_url", label: "Página oficial", kind: "url" },
    { name: "source_url", label: "Enlace de la fuente", kind: "url", required: true },
    {
      name: "verified_on",
      label: "Verificado el",
      kind: "date",
      help: "Hace falta para aprobarlo.",
    },
    {
      section: "Punto en el mapa (opcional)",
      collapsed: true,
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

export function completeTerminals(values: Values, current?: Values): Values {
  if (values["phone"] && !(values["official_url"] && values["verified_on"]))
    throw new PanelError(
      "validation",
      "Para publicar un teléfono hacen falta la página oficial y la fecha de comprobación.",
    );
  return {
    ...values,
    place_type: "transport",
    practical_source_url: values["opening_hours"] ? values["source_url"] : null,
    practical_checked_on: values["opening_hours"] ? (values["verified_on"] ?? limaToday()) : null,
    ...placed(values, current),
  };
}
