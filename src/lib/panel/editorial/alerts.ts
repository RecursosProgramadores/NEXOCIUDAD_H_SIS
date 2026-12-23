// Alertas y emergencias.
import { alertLevels, alertTypes } from "@/lib/alerts";
import { limaToday } from "@/lib/lima-time";
import { PanelError } from "../errors";
import { fromLimaInput } from "../format";
import { checkedDocuments, placed } from "./checks";
import { sourceFields } from "./fields";
import type { ContentDefinition, Values } from "./types";

export const alerts = {
  path: "/panel/alertas",
  plural: "Alertas",
  singular: "alerta",
  create: "Nueva alerta",
  titleColumn: "title",
  fields: [
    { name: "title", label: "Título", kind: "text", required: true, min: 5, max: 160 },
    {
      name: "alert_type",
      label: "Tipo",
      kind: "choice",
      required: true,
      blank: true,
      options: alertTypes,
    },
    {
      name: "alert_level",
      label: "Prioridad",
      kind: "choice",
      required: true,
      blank: true,
      options: alertLevels,
    },
    {
      name: "level_basis",
      label: "Qué dice la fuente sobre esa prioridad",
      kind: "text",
      required: true,
      min: 5,
      max: 300,
      help: "Por ejemplo: Aviso de nivel naranja. Si la fuente no lo dice, elige Informativa.",
    },
    {
      name: "institution",
      label: "Institución",
      kind: "text",
      required: true,
      min: 3,
      max: 160,
      suggestions: [
        "SENAMHI",
        "INDECI",
        "COEN",
        "CENEPRED",
        "Bomberos",
        "Policía Nacional del Perú",
        "Gobierno Regional Huánuco",
        "Municipalidad Provincial de Huánuco",
        "Municipalidad Distrital de Amarilis",
        "Municipalidad Distrital de Pillco Marca",
        "SUTRAN",
        "Provías Nacional",
        "Ministerio de Transportes y Comunicaciones",
        "DIRESA Huánuco",
        "Ministerio de Salud",
        "Electrocentro",
        "SEDA Huánuco",
      ],
    },
    { name: "district_id", label: "Distrito", kind: "district", empty: "Varias zonas" },
    {
      name: "affected_area",
      label: "Zona",
      kind: "text",
      required: true,
      min: 3,
      max: 1000,
      help: "Como la nombra la fuente.",
    },
    {
      name: "summary",
      label: "Descripción",
      kind: "area",
      rows: 3,
      required: true,
      min: 10,
      max: 400,
      help: "Qué ocurre, con tus palabras. Sin nombres ni datos de personas.",
    },
    {
      name: "advice",
      label: "Recomendación oficial",
      kind: "area",
      rows: 3,
      required: true,
      min: 3,
      max: 1500,
    },
    {
      name: "source_url",
      label: "Enlace oficial",
      kind: "url",
      required: true,
      help: "La página o la cuenta verificada de la institución. Nunca cadenas ni capturas.",
    },
    { name: "issued_at", label: "Emitida el", kind: "date", required: true },
    {
      name: "occurred_at",
      label: "Empieza",
      kind: "datetime",
      required: true,
      help: "Hora de Perú.",
    },
    {
      name: "expires_at",
      label: "Termina",
      kind: "datetime",
      help: "Si la fuente no da una fecha, déjala vacía y escribe la condición de cierre.",
    },
    {
      section: "Sin fecha de fin, mapa y documentos",
      collapsed: true,
      name: "close_condition",
      label: "Condición de cierre",
      kind: "text",
      min: 5,
      max: 300,
      help: "Por ejemplo: Hasta que Provías reabra la vía. Saldrá de la web a las 72 horas si nadie vuelve a revisar la fuente.",
    },
    {
      name: "latitude",
      label: "Latitud",
      kind: "number",
      min: -11,
      max: -8.3,
      help: "Solo si la fuente confirma el punto.",
    },
    { name: "longitude", label: "Longitud", kind: "number", min: -77.4, max: -74.6 },
    {
      name: "documents",
      label: "Documentos públicos",
      kind: "lines",
      rows: 2,
      help: "Uno por línea, así: Aviso completo | https://…",
    },
    { name: "body", label: "Texto completo", kind: "area", rows: 5, max: 50000 },
    sourceFields[2]!,
  ],
} as const satisfies ContentDefinition;

export function completeAlerts(values: Values, current?: Values): Values {
  const [start, end] = [String(values["occurred_at"]), values["expires_at"]];
  const open = values["close_condition"] !== null;
  if (!end && !open)
    throw new PanelError(
      "validation",
      "Indica cuándo termina o, si la fuente no lo dice, la condición de cierre.",
    );
  if (!open && String(end) <= start)
    throw new PanelError("validation", "«Termina» debe ser posterior a «Empieza».");
  const from = String(values["institution"]);
  return {
    ...values,
    issued_at: fromLimaInput(`${String(values["issued_at"])}T00:00`),
    documents: checkedDocuments(values["documents"]),
    kind: "editorial",
    origin: from.startsWith("Municipalidad")
      ? "municipality"
      : from.startsWith("Gobierno Regional")
        ? "regional_government"
        : ["Electrocentro", "SEDA Huánuco"].includes(from)
          ? "service_company"
          : "institution",
    consulted_on: current?.["consulted_on"] ?? limaToday(),
    // Quien registra la alerta acaba de leer la fuente. La hora la pone la base.
    ...(!current && { checked_at: new Date().toISOString() }),
    ...placed(values, current),
  };
}
