// Avisos eléctricos.
import { limaToday } from "@/lib/lima-time";
import { powerIncidents, powerInfo, powerInstitutions, storedStates } from "@/lib/power";
import { PanelError } from "../errors";
import { placed } from "./checks";
import { prefixed, sourceFields } from "./fields";
import type { ContentDefinition, Values } from "./types";

export const power = {
  path: "/panel/electricidad",
  plural: "Avisos eléctricos",
  singular: "aviso",
  create: "Nuevo aviso eléctrico",
  titleColumn: "title",
  fields: [
    {
      name: "power_type",
      label: "Tipo",
      kind: "choice",
      required: true,
      blank: true,
      options: {
        ...prefixed("Incidencia", powerIncidents),
        ...prefixed("Información", powerInfo),
      },
    },
    {
      name: "title",
      label: "Título",
      kind: "text",
      required: true,
      min: 5,
      max: 160,
    },
    {
      name: "institution",
      label: "Institución responsable",
      kind: "choice",
      required: true,
      blank: true,
      options: Object.fromEntries(powerInstitutions.map((name) => [name, name])),
    },
    {
      name: "source_url",
      label: "Enlace oficial",
      kind: "url",
      required: true,
      help: "El comunicado de la institución. No uses capturas, cadenas ni blogs.",
    },
    {
      name: "summary",
      label: "Resumen",
      kind: "area",
      rows: 3,
      required: true,
      min: 10,
      max: 400,
      help: "Con tus palabras y sin nombres de personas.",
    },
    {
      section: "Dónde y cuándo (solo en una incidencia)",
      name: "power_state",
      label: "Estado",
      kind: "choice",
      options: storedStates,
      help: "Un corte programado pasa solo a activo cuando llega su hora.",
    },
    { name: "district_id", label: "Distrito", kind: "district", empty: "La fuente no lo dice" },
    {
      name: "affected_area",
      label: "Zona o calles afectadas",
      kind: "area",
      rows: 2,
      min: 3,
      max: 1000,
      nullable: true,
    },
    {
      name: "occurred_at",
      label: "Empieza",
      kind: "datetime",
      help: "Hora de Perú. En un consejo o trámite, la fecha del comunicado.",
    },
    {
      name: "expires_at",
      label: "Vence",
      kind: "datetime",
      help: "A esa hora sale sola de la web. En un consejo o trámite puede quedar vacío.",
    },
    {
      section: "Más datos (opcional)",
      collapsed: true,
      name: "restores_at",
      label: "Restablecimiento estimado",
      kind: "datetime",
      help: "Solo si el comunicado da la hora.",
    },
    {
      name: "advice",
      label: "Qué hacer",
      kind: "area",
      rows: 2,
      min: 5,
      max: 600,
      nullable: true,
    },
    { name: "body", label: "Texto completo", kind: "area", rows: 6, max: 50000 },
    {
      name: "source_text",
      label: "Texto original del comunicado",
      kind: "area",
      rows: 4,
      max: 20000,
      nullable: true,
      help: "Se guarda aparte y no se publica.",
    },
    {
      name: "latitude",
      label: "Latitud",
      kind: "number",
      min: -11,
      max: -8.3,
      help: "Solo si comprobaste el punto. Sin él sale en la lista, no en el mapa.",
    },
    { name: "longitude", label: "Longitud", kind: "number", min: -77.4, max: -74.6 },
    sourceFields[2]!,
  ],
} as const satisfies ContentDefinition;

export function completePower(values: Values, current?: Values): Values {
  const kind = String(values["power_type"]);
  const incident = kind in powerIncidents;
  if (incident) {
    const missing = Object.entries({
      power_state: "el estado",
      affected_area: "la zona afectada",
      occurred_at: "cuándo empieza",
      expires_at: "cuándo vence",
    }).flatMap(([name, label]) => (values[name] ? [] : [label]));
    if (missing.length) throw new PanelError("validation", `Falta indicar ${missing.join(", ")}.`);
  }
  const [start, back, end] = ["occurred_at", "restores_at", "expires_at"].map((name) =>
    values[name] ? Date.parse(String(values[name])) : null,
  ) as [number | null, number | null, number | null];
  if (start !== null && end !== null && end <= start)
    throw new PanelError("validation", "«Vence» debe ser posterior a «Empieza».");
  if (back !== null && ((start !== null && back <= start) || (end !== null && back > end)))
    throw new PanelError(
      "validation",
      "El restablecimiento debe quedar entre «Empieza» y «Vence».",
    );
  const from = String(values["institution"]);
  return {
    ...values,
    // Un consejo o un trámite no está «activo» ni «resuelto».
    ...(!incident && { power_state: null, affected_area: null, restores_at: null }),
    kind: incident ? "editorial" : "guide",
    origin: from.startsWith("Municipalidad")
      ? "municipality"
      : from.startsWith("Gobierno")
        ? "regional_government"
        : from === "Electrocentro"
          ? "service_company"
          : "institution",
    // Día en que se registró la fuente. La hora de verificación la pone la base.
    consulted_on: current?.["consulted_on"] ?? limaToday(),
    ...placed(values, current),
  };
}
