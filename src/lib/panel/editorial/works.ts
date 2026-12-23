// Obras públicas.
import { limaToday } from "@/lib/lima-time";
import { amountKinds, workStates, workTypes } from "@/lib/works";
import { PanelError } from "../errors";
import { fromLimaInput } from "../format";
import { checkedDocuments, checkProgress, placed } from "./checks";
import { sourceFields } from "./fields";
import type { ContentDefinition, Values } from "./types";

export const works = {
  path: "/panel/obras",
  plural: "Obras públicas",
  singular: "obra",
  create: "Nueva obra",
  titleColumn: "title",
  fields: [
    {
      name: "title",
      label: "Nombre de la obra",
      kind: "text",
      required: true,
      min: 5,
      max: 160,
      help: "El nombre oficial, como lo escribe la entidad.",
    },
    {
      name: "institution",
      label: "Entidad responsable",
      kind: "text",
      required: true,
      min: 3,
      max: 160,
      suggestions: [
        "Gobierno Regional Huánuco",
        "Municipalidad Provincial de Huánuco",
        "Municipalidad Distrital de Amarilis",
        "Municipalidad Distrital de Pillco Marca",
        "Municipalidad Provincial de Leoncio Prado",
        "Municipalidad Provincial de Ambo",
        "Provías Nacional",
        "Provías Descentralizado",
        "Ministerio de Vivienda, Construcción y Saneamiento",
        "Autoridad Nacional de Infraestructura",
        "PRONIED",
        "EsSalud",
      ],
    },
    {
      name: "work_type",
      label: "Tipo",
      kind: "choice",
      required: true,
      blank: true,
      options: workTypes,
    },
    { name: "district_id", label: "Distrito", kind: "district", empty: "La fuente no lo dice" },
    {
      name: "work_state",
      label: "Estado",
      kind: "choice",
      options: workStates,
      empty: "Pendiente de verificación oficial",
      help: "Solo el que confirme la fuente.",
    },
    { name: "occurred_at", label: "Fecha de inicio", kind: "date" },
    {
      name: "source_url",
      label: "Enlace oficial",
      kind: "url",
      required: true,
      help: "La página de la entidad, INVIERTE.pe, INFOBRAS o SEACE. No uses redes sociales ni blogs.",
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
      name: "latitude",
      label: "Latitud (opcional)",
      kind: "number",
      min: -11,
      max: -8.3,
      help: "Solo si comprobaste el punto. Sin él sale en la lista, no en el mapa.",
    },
    { name: "longitude", label: "Longitud (opcional)", kind: "number", min: -77.4, max: -74.6 },
    {
      section: "Más datos (solo si la fuente los publica)",
      collapsed: true,
      name: "progress",
      label: "Avance (%)",
      kind: "number",
      min: 0,
      max: 100,
    },
    {
      name: "progress_on",
      label: "Fecha de ese avance",
      kind: "date",
      help: "El día del reporte o de la nota.",
    },
    { name: "due_on", label: "Culminación prevista", kind: "date" },
    { name: "amount", label: "Monto en soles", kind: "number", min: 0.01, max: 999999999999 },
    {
      name: "amount_kind",
      label: "Qué es ese monto",
      kind: "choice",
      options: amountKinds,
    },
    { name: "contractor", label: "Contratista", kind: "text", min: 3, max: 200 },
    {
      name: "work_site",
      label: "Centro poblado, calle o referencia",
      kind: "text",
      min: 3,
      max: 300,
    },
    {
      name: "affected_area",
      label: "Calles o zonas afectadas",
      kind: "area",
      rows: 2,
      min: 3,
      max: 1000,
      nullable: true,
    },
    { name: "executing_unit", label: "Unidad ejecutora", kind: "text", min: 3, max: 160 },
    {
      name: "investment_code",
      label: "Código Único de Inversión",
      kind: "text",
      min: 5,
      max: 8,
      help: "Solo números. Evita registrar dos veces la misma obra.",
    },
    { name: "beneficiaries", label: "Beneficiarios", kind: "text", min: 3, max: 300 },
    {
      name: "documents",
      label: "Documentos públicos",
      kind: "lines",
      rows: 3,
      help: "Uno por línea, así: Resolución de inicio | https://…",
    },
    { name: "body", label: "Texto completo", kind: "area", rows: 6, max: 50000 },
    sourceFields[2]!,
  ],
} as const satisfies ContentDefinition;

export function completeWorks(values: Values, current?: Values): Values {
  const today = limaToday();
  const [start, due] = [values["occurred_at"], values["due_on"]];
  if (start && due && String(due) < String(start))
    throw new PanelError("validation", "La culminación debe ser posterior al inicio.");
  checkProgress(values["progress"], values["progress_on"], today);
  if ((values["amount"] === null) !== (values["amount_kind"] === null))
    throw new PanelError("validation", "Un monto necesita también «Qué es ese monto».");
  if (values["investment_code"] && !/^\d{5,8}$/.test(String(values["investment_code"])))
    throw new PanelError("validation", "El Código Único de Inversión lleva solo números.");
  const documents = checkedDocuments(values["documents"]);
  const from = String(values["institution"]);
  return {
    ...values,
    occurred_at: start ? fromLimaInput(`${String(start)}T00:00`) : null,
    documents,
    kind: "editorial",
    origin: from.startsWith("Municipalidad")
      ? "municipality"
      : from.startsWith("Gobierno Regional")
        ? "regional_government"
        : "institution",
    consulted_on: current?.["consulted_on"] ?? today,
    // Quien registra la obra acaba de leer la fuente. La hora la pone la base.
    ...(!current && { checked_at: new Date().toISOString() }),
    ...placed(values, current),
  };
}
