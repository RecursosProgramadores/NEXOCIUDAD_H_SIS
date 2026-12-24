// De qué se compone el formulario de cada contenido del panel.

export type ContentType =
  | "publications"
  | "events"
  | "services"
  | "places"
  | "tourism"
  | "groups"
  /** Campañas de salud: son eventos con sus propios datos. */
  | "campaigns"
  /** Establecimientos de salud: son lugares con sus propios datos. */
  | "facilities"
  /** Instituciones: son lugares con sus propios datos. */
  | "institutions"
  /** Trámites: son servicios de una institución. */
  | "procedures"
  /** Comercios: son lugares con sus propios datos. */
  | "businesses"
  /** Espacios pagados de un comercio, con fechas. */
  | "promotions"
  | "incidents"
  /** Avisos eléctricos: son publicaciones con sus propios datos. */
  | "power"
  | "works"
  | "alerts"
  | "transport"
  | "terminals"
  | "opportunities"
  | "schools";

type FieldKind =
  | "text"
  | "area"
  | "lines"
  | "datetime"
  | "url"
  | "image"
  | "email"
  | "category"
  | "district"
  | "source"
  | "place"
  | "group"
  | "event"
  | "report"
  | "route"
  | "number"
  | "choice"
  | "date"
  | "topics"
  | "check";

export type ContentField = {
  name: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  min?: number;
  /** En texto, longitud; en números, valor. */
  max?: number;
  rows?: number;
  help?: string;
  options?: Record<string, string>;
  /** Un desplegable obligatorio que empieza sin elegir: evita guardar la primera opción sin querer. */
  blank?: boolean;
  /** Valores frecuentes que se ofrecen al escribir. */
  suggestions?: readonly string[];
  /** Texto de la opción vacía, si no es la habitual. */
  empty?: string;
  step?: number;
  /** Título que abre un grupo de campos. */
  section?: string;
  /** El grupo empieza plegado: son datos opcionales. */
  collapsed?: boolean;
  /** Solo tiene sentido cuando ya se publicó. */
  afterPublishing?: boolean;
  /** Un texto vacío se guarda como null, no como "". */
  nullable?: boolean;
};

/** Una fila o un formulario ya leído: cada columna con su valor. */
export type Values = Record<string, unknown>;

/** Cómo se llama un contenido en el panel y qué campos tiene. */
export type ContentDefinition = {
  path: string;
  plural: string;
  singular: string;
  create: string;
  titleColumn: string;
  fields: ContentField[];
};
