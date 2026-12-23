import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { getSupabase } from "@/lib/supabase";

import type { Database } from "./database.types";
import { PanelError, toPanelError, unwrap } from "./errors";
import { imageAlt } from "./image-details";
import { fromLimaInput, toLimaInput } from "./format";
import type { EditorialStatus } from "./permissions";
import { facilityNames, institutionNames, newsOrigins } from "@/lib/city-content";
import { businessModes, businessTypes, promotionLabels, verifiedViaNames } from "@/lib/commerce";
import { educationLevels, educationModalities, educationTypes, schoolKinds } from "@/lib/education";
import { campaignThemes, healthThemes } from "@/lib/health";
import { powerIncidents, powerInfo, powerInstitutions, storedStates } from "@/lib/power";
import { modalityNames, procedureTopics } from "@/lib/procedures";
import { ALERT_TAG, securityThemes } from "@/lib/security";
import { topicNames } from "@/lib/tourism";
import { incidentTypes, terminalKinds, transportTypes } from "@/lib/traffic";
import { alertLevels, alertTypes } from "@/lib/alerts";
import { amountKinds, workStates, workTypes } from "@/lib/works";
import { cleanSearch, PAGE_SIZE } from "./reports";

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

const sourceFields: ContentField[] = [
  { name: "source_id", label: "Fuente registrada", kind: "source" },
  {
    name: "source_url",
    label: "Enlace de la fuente",
    kind: "url",
    help: "Hace falta una fuente registrada o un enlace para poder aprobar.",
  },
  {
    name: "is_demo",
    label: "Es contenido de prueba. No se podrá publicar.",
    kind: "check",
  },
];

export const eventTypeNames = {
  cuadrilla: "Cuadrilla",
  misa: "Misa o celebración religiosa",
  concierto: "Concierto",
  feria: "Feria",
  desfile: "Desfile o pasacalle",
  salud: "Campaña de salud",
  taller: "Taller",
  deporte: "Deporte",
  otro: "Otro",
};

export const confirmationNames = {
  pending_confirmation: "Por confirmar",
  confirmed: "Confirmada",
  changed: "Modificada",
  cancelled: "Cancelada",
};

const prefixed = (section: string, names: Record<string, string>) =>
  Object.fromEntries(Object.entries(names).map(([key, name]) => [key, `${section}: ${name}`]));

const mediaFields: ContentField[] = [
  {
    name: "image_url",
    label: "Imagen",
    kind: "image",
  },
  { name: "image_credit", label: "Autor de la imagen", kind: "text", min: 2, max: 200 },
  { name: "video_url", label: "Video de referencia (enlace https)", kind: "url" },
];

/** Lugar registrado: sitúa el contenido en el mapa cuando el lugar está publicado. */
const placeField: ContentField = {
  name: "place_id",
  label: "Lugar registrado",
  kind: "place",
  help: "Opcional. Lo muestra en el mapa cuando ese lugar está publicado.",
};

/** Qué cambia entre publicaciones, eventos, servicios y lugares. El circuito editorial es el mismo. */
export const contentTypes = {
  publications: {
    path: "/panel/publicaciones",
    plural: "Publicaciones",
    singular: "publicación",
    create: "Nueva publicación",
    titleColumn: "title",
    fields: [
      {
        name: "title",
        label: "Título",
        kind: "text",
        required: true,
        min: 5,
        max: 160,
        help: "Di lo que pasó, sin exagerar ni afirmar lo que la fuente no dice.",
      },
      {
        name: "summary",
        label: "Bajada",
        kind: "area",
        rows: 2,
        required: true,
        min: 10,
        max: 400,
      },
      {
        name: "body",
        label: "Texto",
        kind: "area",
        rows: 10,
        max: 50_000,
        help: "Redacción propia. No copies artículos de otros medios.",
      },
      { name: "category_id", label: "Categoría", kind: "category", required: true },
      { name: "district_id", label: "Distrito", kind: "district" },
      {
        name: "kind",
        label: "Tipo",
        kind: "choice",
        required: true,
        options: {
          editorial: "Editorial",
          community: "Comunidad",
          agenda: "Agenda",
          guide: "Guía",
        },
        help: "En Noticias salen Editorial y Comunidad.",
      },
      {
        section: "Fuente",
        name: "origin",
        label: "De dónde viene",
        kind: "choice",
        required: true,
        options: { manual: newsOrigins["manual"]!, ...newsOrigins },
      },
      ...sourceFields.slice(0, 2),
      { name: "occurred_at", label: "Fecha del hecho", kind: "datetime", help: "Hora de Perú." },
      { name: "consulted_on", label: "Fuente consultada el", kind: "date" },
      { name: "verified_on", label: "Verificado el", kind: "date" },
      {
        name: "expires_at",
        label: "Deja de ser actualidad",
        kind: "datetime",
        help: "Desde esa hora ya no es pública. Se conserva aquí.",
      },
      {
        name: "correction_note",
        label: "Corrección pública",
        kind: "area",
        rows: 2,
        min: 5,
        max: 600,
        nullable: true,
        afterPublishing: true,
        help: "Si corriges un error, explica qué cambió. Se muestra en la noticia con su fecha.",
      },
      ...sourceFields.slice(2),
      {
        section: "Solo para Seguridad y Salud",
        collapsed: true,
        name: "tags",
        label: "Temas",
        kind: "topics",
        options: {
          [ALERT_TAG]: "Es una alerta oficial",
          ...prefixed("Seguridad", securityThemes),
          ...prefixed("Salud", healthThemes),
        },
      },
      {
        section: "Origen interno",
        collapsed: true,
        name: "report_id",
        label: "Reporte ciudadano verificado",
        kind: "report",
        help: "Solo si «De dónde viene» es un reporte ciudadano. Nunca se publica quién lo envió.",
      },
      {
        name: "source_text",
        label: "Texto original de la fuente",
        kind: "area",
        rows: 5,
        max: 20_000,
        nullable: true,
        help: "Solo para el equipo, como respaldo. No sale en la web.",
      },
      {
        section: "Relacionado, destacado y buscadores",
        collapsed: true,
        name: "place_id",
        label: "Lugar relacionado",
        kind: "place",
      },
      { name: "event_id", label: "Actividad de la Agenda", kind: "event" },
      {
        name: "featured_position",
        label: "Posición destacada",
        kind: "number",
        min: 1,
        max: 6,
        help: "Del 1 al 6; se muestran las tres primeras. Vacío: no se destaca.",
      },
      {
        name: "byline",
        label: "Firma",
        kind: "text",
        min: 3,
        max: 120,
        help: "Quién responde por el texto. Vacío: NexoCiudad.",
      },
      { name: "seo_title", label: "Título para buscadores", kind: "text", min: 5, max: 70 },
      {
        name: "seo_description",
        label: "Descripción para buscadores",
        kind: "area",
        rows: 2,
        min: 20,
        max: 170,
        nullable: true,
      },
      {
        section: "Punto en el mapa",
        collapsed: true,
        name: "latitude",
        label: "Latitud",
        kind: "number",
        min: -90,
        max: 90,
      },
      { name: "longitude", label: "Longitud", kind: "number", min: -180, max: 180 },
      { name: "location_source", label: "Fuente de la ubicación", kind: "text", min: 3, max: 200 },
      {
        name: "location_verified_on",
        label: "Ubicación comprobada el",
        kind: "date",
        help: "Sin esta fecha, no sale en el mapa.",
      },
    ],
  },
  events: {
    path: "/panel/eventos",
    plural: "Eventos",
    singular: "evento",
    create: "Nuevo evento",
    titleColumn: "title",
    fields: [
      { name: "title", label: "Nombre", kind: "text", required: true, min: 5, max: 160 },
      {
        name: "summary",
        label: "Resumen",
        kind: "area",
        rows: 2,
        required: true,
        min: 10,
        max: 400,
      },
      { name: "description", label: "Descripción", kind: "area", rows: 6 },
      {
        section: "Tipo",
        name: "event_type",
        label: "Tipo de actividad",
        kind: "choice",
        required: true,
        options: eventTypeNames,
      },
      {
        name: "group_id",
        label: "Evento cultural al que pertenece",
        kind: "group",
        help: "Así esta fecha aparece en su ficha de Eventos. Cada fecha es una actividad aparte.",
      },
      { name: "category_id", label: "Categoría", kind: "category" },
      { name: "district_id", label: "Distrito", kind: "district" },
      {
        section: "Fecha y confirmación",
        name: "starts_at",
        label: "Empieza",
        kind: "datetime",
        required: true,
        help: "Hora de Perú.",
      },
      { name: "ends_at", label: "Termina", kind: "datetime", help: "Opcional. Hora de Perú." },
      {
        name: "confirmation",
        label: "Confirmación",
        kind: "choice",
        required: true,
        options: confirmationNames,
        help: "«Confirmada» solo si la fuente lo confirma para esta fecha.",
      },
      {
        name: "change_note",
        label: "Qué cambió",
        kind: "area",
        rows: 2,
        min: 5,
        max: 400,
        nullable: true,
        help: "Obligatorio si cambió o se canceló. Lo verá el público.",
      },
      {
        section: "Lugar y recorrido",
        name: "venue_name",
        label: "Lugar",
        kind: "text",
        max: 160,
      },
      placeField,
      { name: "start_point", label: "Punto de inicio", kind: "text", min: 3, max: 200 },
      {
        name: "route_stops",
        label: "Recorrido",
        kind: "lines",
        rows: 4,
        help: "Una calle o parada por línea, en orden.",
      },
      { name: "end_point", label: "Punto de llegada", kind: "text", min: 3, max: 200 },
      {
        section: "Coordenadas comprobadas",
        name: "start_latitude",
        label: "Latitud del inicio",
        kind: "number",
        min: -11,
        max: -8.3,
      },
      {
        name: "start_longitude",
        label: "Longitud del inicio",
        kind: "number",
        min: -77.4,
        max: -74.6,
      },
      { name: "end_latitude", label: "Latitud de la llegada", kind: "number", min: -11, max: -8.3 },
      {
        name: "end_longitude",
        label: "Longitud de la llegada",
        kind: "number",
        min: -77.4,
        max: -74.6,
      },
      {
        name: "route_path",
        label: "Trazado del recorrido",
        kind: "route",
        rows: 4,
        help: "Opcional. Un punto por línea: «-9.93062, -76.24223». Solo con un recorrido comprobado.",
      },
      { name: "location_source", label: "Fuente de la ubicación", kind: "text", min: 3, max: 200 },
      {
        name: "location_verified_on",
        label: "Ubicación comprobada el",
        kind: "date",
        help: "Con coordenadas, no se puede aprobar sin esta fecha. Sin coordenadas, sale «Ubicación pendiente de verificación».",
      },
      {
        section: "Organización y medios",
        name: "organizer",
        label: "Organiza",
        kind: "text",
        max: 160,
      },
      {
        name: "public_contact",
        label: "Contacto público",
        kind: "text",
        min: 5,
        max: 160,
        help: "Solo un contacto institucional o uno con autorización para publicarlo.",
      },
      ...mediaFields,
      ...sourceFields,
      { name: "verified_on", label: "Datos verificados el", kind: "date" },
    ],
  },
  groups: {
    path: "/panel/cuadrillas",
    plural: "Eventos culturales",
    singular: "evento cultural",
    create: "Nuevo evento cultural",
    titleColumn: "name",
    fields: [
      { name: "name", label: "Título", kind: "text", required: true, min: 3, max: 120 },
      {
        name: "group_type",
        label: "Categoría cultural",
        kind: "choice",
        required: true,
        options: {
          festividad: "Festividad",
          cuadrilla: "Cuadrilla",
          danza: "Danza",
          feria: "Feria",
          concierto: "Concierto",
          exposicion: "Exposición",
          tradicion: "Tradición",
          historia: "Historia cultural",
          organizacion: "Organización local",
          banda: "Banda",
          otro: "Otro",
        },
      },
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
        name: "history",
        label: "Historia o contexto cultural",
        kind: "area",
        rows: 8,
        max: 5000,
        help: "Solo lo que diga una fuente comprobada. Separa los párrafos con una línea en blanco.",
      },
      { name: "district_id", label: "Distrito", kind: "district" },
      { name: "neighborhood", label: "Barrio o comunidad", kind: "text", min: 2, max: 120 },
      {
        name: "source_url",
        label: "Enlace de la fuente",
        kind: "url",
        help: "De dónde salen estos datos. Hace falta para aprobar.",
      },
      {
        name: "confirmation",
        label: "¿La organización lo confirmó?",
        kind: "choice",
        required: true,
        options: {
          pending_confirmation: "Por confirmar",
          confirmed: "Confirmado",
          changed: "Modificado",
          cancelled: "Cancelado",
          finished: "Finalizado",
        },
      },
      {
        section: "Más datos (opcional)",
        collapsed: true,
        name: "is_negritos",
        label: "Es de la «Ruta de los Negritos de Huánuco»",
        kind: "check",
      },
      { name: "is_christmas", label: "Es de «Navidad en Huánuco»", kind: "check" },
      {
        name: "social_urls",
        label: "Redes sociales oficiales",
        kind: "lines",
        rows: 2,
        help: "Un enlace https por línea, hasta 6.",
      },
      {
        name: "public_contact",
        label: "Contacto público",
        kind: "text",
        min: 5,
        max: 160,
        help: "Solo con autorización para publicarlo.",
      },
      {
        name: "featured_position",
        label: "Destacar en la web (posición 1 a 12)",
        kind: "number",
        min: 1,
        max: 12,
      },
      {
        name: "change_note",
        label: "Qué cambió o por qué se canceló",
        kind: "area",
        rows: 2,
        min: 5,
        max: 400,
        nullable: true,
        help: "Solo si está modificado o cancelado. Lo verá el público.",
      },
      {
        name: "is_demo",
        label: "Es contenido de prueba. No se podrá publicar.",
        kind: "check",
      },
    ],
  },
  services: {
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
  },
  places: {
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
  },
  campaigns: {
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
  },
  facilities: {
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
  },
  procedures: {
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
  },
  institutions: {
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
  },
  businesses: {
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
  },
  promotions: {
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
  },
  incidents: {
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
  },
  power: {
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
  },
  works: {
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
  },
  alerts: {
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
  },
  transport: {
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
  },
  terminals: {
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
  },
  opportunities: {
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
  },
  schools: {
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
  },
  tourism: {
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
  },
} as const satisfies Record<
  ContentType,
  {
    path: string;
    plural: string;
    singular: string;
    create: string;
    titleColumn: string;
    fields: ContentField[];
  }
>;

/**
 * Turismo es una vista de `places` con más campos. Las tablas comparten columnas editoriales, pero TypeScript no puede operar sobre una unión
 * de tablas. Se tipa como una sola, y las filas se validan al leerlas.
 */
const table = (type: ContentType) =>
  getSupabase().from(
    (["tourism", "facilities", "institutions", "businesses", "terminals", "schools"].includes(type)
      ? "places"
      : ["incidents", "power", "works", "alerts"].includes(type)
        ? "publications"
        : type === "procedures" || type === "transport" || type === "opportunities"
          ? "services"
          : type === "campaigns"
            ? "events"
            : type === "groups"
              ? "cultural_groups"
              : type === "promotions"
                ? "business_promotions"
                : type) as "publications",
  );

const statuses = [
  "draft",
  "in_review",
  "approved",
  "published",
  "needs_update",
  "cancelled",
  "finished",
  "archived",
] as const;

export const contentFiltersSchema = z.object({
  estado: z
    .enum([...statuses, "por_confirmar", "todos"])
    .catch("todos")
    .default("todos"),
  q: z.string().max(80).optional().catch(undefined),
  /** Solo en fichas culturales: las de la Ruta de los Negritos. */
  ruta: z.literal("negritos").optional().catch(undefined),
  /** Solo lo de una categoría. */
  categoria: z.literal("salud").optional().catch(undefined),
  pagina: z.number().int().min(1).max(5000).catch(1).default(1),
});
export type ContentFilters = z.output<typeof contentFiltersSchema>;

const listRow = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(statuses),
  verification: z.enum(["unverified", "verified", "official"]),
  is_demo: z.boolean(),
  created_by: z.string().nullable(),
  updated_at: z.string(),
  expires_at: z.string().nullish(),
  starts_at: z.string().nullish(),
  confirmation: z.string().nullish(),
});
export type ContentRow = z.output<typeof listRow>;

/** Columnas que solo tienen algunos listados. */
const listExtra: Partial<Record<ContentType, string>> = {
  publications: ",expires_at",
  incidents: ",expires_at",
  power: ",expires_at",
  alerts: ",expires_at",
  opportunities: ",expires_at:closes_at",
  groups: ",confirmation",
  campaigns: ",expires_at:ends_at,starts_at",
  promotions: ",expires_at:ends_on,starts_at:starts_on",
};

export const contentListQuery = (type: ContentType, filters: ContentFilters) =>
  queryOptions({
    queryKey: ["panel", "content", type, "list", filters],
    queryFn: async () => {
      const { titleColumn } = contentTypes[type];
      let query = table(type).select(
        `id,title:${titleColumn},status,verification,is_demo,created_by,updated_at${listExtra[type] ?? ""}${filters.categoria ? ",category:categories!inner(slug)" : ""}`,
        { count: "exact" },
      );
      // Los lugares turísticos tienen su propio módulo.
      if (type === "places")
        query = query
          .eq("topics" as "slug", "{}")
          .not("place_type" as "slug", "in", "(health,institution,commerce,transport)")
          .is("education_kind" as "slug", null);
      if (type === "opportunities") query = query.not("education_type" as "slug", "is", null);
      if (type === "schools") query = query.not("education_kind" as "slug", "is", null);
      if (type === "publications")
        query = query
          .is("incident_type", null)
          .is("power_type" as "slug", null)
          .is("work_type" as "slug", null)
          .is("alert_type" as "slug", null);
      if (type === "power") query = query.not("power_type" as "slug", "is", null);
      if (type === "works") query = query.not("work_type" as "slug", "is", null);
      if (type === "alerts") query = query.not("alert_type" as "slug", "is", null);
      if (type === "incidents") query = query.not("incident_type", "is", null);
      if (type === "transport") query = query.not("transport_type" as "slug", "is", null);
      if (type === "terminals") query = query.eq("place_type" as "slug", "transport");
      if (type === "services")
        query = query
          .is("procedure_topic" as "slug", null)
          .is("transport_type" as "slug", null)
          .is("education_type" as "slug", null);
      if (type === "procedures") query = query.not("procedure_topic" as "slug", "is", null);
      if (type === "institutions") query = query.eq("place_type" as "slug", "institution");
      if (type === "businesses") query = query.eq("place_type" as "slug", "commerce");
      // Las campañas y los establecimientos se llevan en Salud.
      if (type === "facilities") query = query.eq("place_type" as "slug", "health");
      if (type === "campaigns") query = query.eq("event_type" as "slug", "salud");
      if (filters.categoria) query = query.eq("category.slug" as "slug", filters.categoria);
      if (type === "groups" && filters.ruta) query = query.eq("is_negritos" as "slug", "true");
      if (filters.estado === "por_confirmar") {
        // La confirmación es aparte del circuito editorial; lo archivado ya no espera respuesta.
        if (type === "groups" || type === "events")
          query = query
            .eq("confirmation" as "slug", "pending_confirmation")
            .neq("status", "archived");
      } else if (filters.estado !== "todos") query = query.eq("status", filters.estado);
      const text = cleanSearch(filters.q ?? "");
      if (text) query = query.ilike(titleColumn, `%${text}%`);
      const first = (filters.pagina - 1) * PAGE_SIZE;
      const { data, error, count, status } = await query
        .order("updated_at", { ascending: false })
        .range(first, first + PAGE_SIZE - 1);
      if (error?.code === "PGRST103") return { rows: [], total: count ?? 0 };
      if (error) throw toPanelError({ ...error, status });
      return { rows: z.array(listRow).parse(data), total: count ?? 0 };
    },
  });

const detailRow = z
  .object({
    id: z.string(),
    slug: z.string(),
    status: z.enum(statuses),
    verification: z.enum(["unverified", "verified", "official"]),
    is_demo: z.boolean(),
    created_by: z.string().nullable(),
    approved_by: z.string().nullable(),
    updated_at: z.string(),
    published_at: z.string().nullable(),
  })
  .passthrough();
export type ContentDetail = z.output<typeof detailRow>;

export const contentDetailQuery = (type: ContentType, id: string) =>
  queryOptions({
    queryKey: ["panel", "content", type, "detail", id],
    queryFn: async () =>
      detailRow.parse(await unwrap(table(type).select("*").eq("id", id).single())),
    // Una recarga en segundo plano no debe competir con lo que se está escribiendo.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

export const revisionsQuery = (id: string) =>
  queryOptions({
    queryKey: ["panel", "content", "publications", "revisions", id],
    queryFn: () =>
      unwrap(
        getSupabase()
          .from("publication_revisions")
          .select("id,revision_number,status,title,edited_by,created_at")
          .eq("publication_id", id)
          .order("revision_number", { ascending: false }),
      ),
  });

export const sourceOptionsQuery = queryOptions({
  queryKey: ["panel", "sources", "options"],
  queryFn: () => unwrap(getSupabase().from("sources").select("id,name,status").order("name")),
});

export const groupOptionsQuery = queryOptions({
  queryKey: ["panel", "content", "groups", "options"],
  queryFn: () =>
    unwrap(
      getSupabase()
        .from("cultural_groups")
        .select("id,name,status")
        .neq("status", "archived")
        .order("name"),
    ),
});

export const placeOptionsQuery = queryOptions({
  queryKey: ["panel", "content", "places", "options"],
  queryFn: () =>
    unwrap(
      getSupabase()
        .from("places")
        .select("id,name,status,place_type")
        .neq("status", "archived")
        .order("name")
        // Los centros de salud suman cientos: el tope es el de la base.
        .limit(1000),
    ),
});

export const eventOptionsQuery = queryOptions({
  queryKey: ["panel", "content", "events", "options"],
  queryFn: () =>
    unwrap(
      getSupabase()
        .from("events")
        .select("id,title,status,starts_at")
        .in("status", ["draft", "in_review", "approved", "published"])
        .order("starts_at", { ascending: false })
        .limit(300),
    ),
});

/** Fechas de la Agenda enlazadas a una ficha cultural, en cualquier estado. */
export const groupDatesQuery = (groupId: string) =>
  queryOptions({
    queryKey: ["panel", "content", "events", "group", groupId],
    queryFn: () =>
      unwrap(
        getSupabase()
          .from("events")
          .select("id,title,status,starts_at,confirmation")
          .eq("group_id", groupId)
          .order("starts_at", { ascending: false })
          .limit(50),
      ),
  });

type RecordEntity =
  "publications" | "cultural_groups" | "places" | "services" | "business_promotions";

/** Quién cambió qué. La base registra los campos, no sus valores. */
export const recordHistoryQuery = (entity: RecordEntity, id: string) =>
  queryOptions({
    queryKey: ["panel", "content", entity, "history", id],
    queryFn: () =>
      unwrap(
        getSupabase()
          .from("audit_logs")
          .select("id,action,actor_id,changes,created_at")
          .eq("entity", entity)
          .eq("entity_id", id)
          .order("id", { ascending: false })
          .limit(50),
      ),
  });

/** Valor inicial de un campo del formulario a partir de la fila. */
export function fieldValue(field: ContentField, row: Record<string, unknown> | undefined): string {
  const value = row?.[field.name];
  if (value === null || value === undefined) return "";
  if (field.kind === "topics") return Array.isArray(value) ? value.join(",") : "";
  if (field.kind === "lines") return Array.isArray(value) ? value.join("\n") : "";
  if (field.kind === "route") {
    return Array.isArray(value)
      ? value.map((point) => (point as number[]).join(", ")).join("\n")
      : "";
  }
  if (field.kind === "datetime") return toLimaInput(String(value));
  // Una columna con hora en un campo de fecha: el día que era en Perú.
  if (field.kind === "date" && String(value).includes("T"))
    return toLimaInput(String(value)).slice(0, 10);
  return String(value);
}

/** Convierte el formulario en columnas: lo vacío pasa a null y las horas de Perú a UTC. */
export function readContentForm(type: ContentType, form: FormData): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const field of contentTypes[type].fields as readonly ContentField[]) {
    // Un campo que no se mostró no se toca.
    if (field.afterPublishing && !form.has(field.name)) continue;
    const raw = String(form.get(field.name) ?? "").trim();
    if (field.kind === "check") values[field.name] = form.has(field.name);
    else if (field.kind === "topics") values[field.name] = form.getAll(field.name).map(String);
    else if (field.kind === "lines") {
      values[field.name] = raw
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
    } else if (field.kind === "route") values[field.name] = readRoute(raw);
    else if (field.kind === "datetime") values[field.name] = raw ? fromLimaInput(raw) : null;
    else if (field.kind === "number") values[field.name] = raw ? Number(raw) : null;
    // body y description no admiten null en la base.
    else values[field.name] = raw || (field.kind === "area" && !field.nullable ? "" : null);
  }
  return values;
}

/** Un documento por línea: «Título | enlace». */
function checkedDocuments(value: unknown): string[] | null {
  const lines = value as string[];
  if (lines.some((line) => !/^[^|]{3,120} \| https?:\/\/[^\s|]+$/.test(line)))
    throw new PanelError("validation", "Escribe cada documento así: Resolución | https://…");
  return lines.length ? lines : null;
}

/**
 * Completa lo que el formulario no pide: en los eventos, la descripción de la imagen; en las
 * fichas culturales, el día en que se consultó la fuente.
 */
export function withDetails(
  type: ContentType,
  values: Record<string, unknown>,
  current?: Record<string, unknown>,
): Record<string, unknown> {
  if (type === "events") {
    const url = values["image_url"];
    if (url && !values["image_credit"])
      throw new PanelError("validation", "Escribe el autor de la imagen.");
    const kept = url && current?.["image_url"] === url ? current["image_alt"] : null;
    return { ...values, image_alt: url ? (kept ?? imageAlt(String(values["title"]))) : null };
  }
  if (type === "campaigns") {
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
  if (type === "facilities") {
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
      practical_checked_on: values["opening_hours"]
        ? (values["verified_on"] ?? toLimaInput(new Date().toISOString()).slice(0, 10))
        : null,
      location_source: located ? (current?.["location_source"] ?? "Fuente oficial enlazada") : null,
      location_verified_on: located ? values["verified_on"] : null,
    };
  }
  if (type === "institutions") {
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
      values["latitude"] !== current?.["latitude"] ||
      values["longitude"] !== current?.["longitude"];
    const today = toLimaInput(new Date().toISOString()).slice(0, 10);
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
  if (type === "businesses") {
    noSuperlatives(values["summary"]);
    if (values["business_mode"] === "local" && !values["address"])
      throw new PanelError("validation", "Un negocio con local necesita su dirección.");
    const located = values["latitude"] !== null && values["longitude"] !== null;
    const moved =
      values["latitude"] !== current?.["latitude"] ||
      values["longitude"] !== current?.["longitude"];
    const today = toLimaInput(new Date().toISOString()).slice(0, 10);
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
  if (type === "incidents") {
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
      if (missing.length)
        throw new PanelError("validation", `Falta indicar ${missing.join(", ")}.`);
      if (String(values["expires_at"]) <= String(values["occurred_at"]))
        throw new PanelError("validation", "«Vigente hasta» debe ser posterior a «Desde».");
    }
    if (["desvio", "ruta-alterna"].includes(kind) && !values["detour"])
      throw new PanelError("validation", "Explica por dónde ir en «Desvío o ruta alterna».");
    if (values["route_path"] && values["latitude"] === null)
      throw new PanelError("validation", "El trazado necesita también un punto comprobado.");
    return { ...values, kind: advice ? "guide" : "editorial", ...placed(values, current) };
  }
  if (type === "power") {
    const kind = String(values["power_type"]);
    const incident = kind in powerIncidents;
    if (incident) {
      const missing = Object.entries({
        power_state: "el estado",
        affected_area: "la zona afectada",
        occurred_at: "cuándo empieza",
        expires_at: "cuándo vence",
      }).flatMap(([name, label]) => (values[name] ? [] : [label]));
      if (missing.length)
        throw new PanelError("validation", `Falta indicar ${missing.join(", ")}.`);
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
      consulted_on: current?.["consulted_on"] ?? toLimaInput(new Date().toISOString()).slice(0, 10),
      ...placed(values, current),
    };
  }
  if (type === "works") {
    const today = toLimaInput(new Date().toISOString()).slice(0, 10);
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
  if (type === "alerts") {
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
      consulted_on: current?.["consulted_on"] ?? toLimaInput(new Date().toISOString()).slice(0, 10),
      // Quien registra la alerta acaba de leer la fuente. La hora la pone la base.
      ...(!current && { checked_at: new Date().toISOString() }),
      ...placed(values, current),
    };
  }
  if (type === "transport")
    return {
      ...values,
      summary: `${transportTypes[String(values["transport_type"])]} entre ${String(values["origin"])} y ${String(values["destination"])}.`,
    };
  if (type === "opportunities") {
    const [opens, closes] = [values["opens_at"], values["closes_at"]];
    if (opens && closes && String(closes) <= String(opens))
      throw new PanelError("validation", "El cierre debe ser posterior al inicio.");
    return values;
  }
  if (type === "schools") {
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
      practical_checked_on: values["opening_hours"]
        ? (values["verified_on"] ?? toLimaInput(new Date().toISOString()).slice(0, 10))
        : null,
      ...placed(values, current),
    };
  }
  if (type === "terminals") {
    if (values["phone"] && !(values["official_url"] && values["verified_on"]))
      throw new PanelError(
        "validation",
        "Para publicar un teléfono hacen falta la página oficial y la fecha de comprobación.",
      );
    return {
      ...values,
      place_type: "transport",
      practical_source_url: values["opening_hours"] ? values["source_url"] : null,
      practical_checked_on: values["opening_hours"]
        ? (values["verified_on"] ?? toLimaInput(new Date().toISOString()).slice(0, 10))
        : null,
      ...placed(values, current),
    };
  }
  if (type === "promotions") {
    noSuperlatives(values["offer"], values["details"]);
    if (values["tier"] === "campaign" && !values["offer"])
      throw new PanelError("validation", "Escribe la oferta de la campaña.");
    if (String(values["ends_on"]) < String(values["starts_on"]))
      throw new PanelError("validation", "La fecha de fin debe ser igual o posterior al inicio.");
    return values;
  }
  if (type === "procedures") {
    const page = values["website_url"];
    const kept = page === current?.["website_url"] ? current?.["source_url"] : null;
    return { ...values, source_url: kept ?? page };
  }
  if (type === "groups") {
    if (["changed", "cancelled"].includes(String(values["confirmation"])) && !values["change_note"])
      throw new PanelError(
        "validation",
        "En «Más datos», escribe qué cambió o por qué se canceló.",
      );
    const url = values["source_url"];
    const before = current?.["source_url"] ?? null;
    if (url === before && (!url || current?.["consulted_on"])) return values;
    return {
      ...values,
      consulted_on: url ? toLimaInput(new Date().toISOString()).slice(0, 10) : null,
      // La fuente registrada era la del enlace anterior.
      ...(before && url !== before ? { source_id: null } : {}),
    };
  }
  return values;
}

/** Un avance sin fecha, o con una que aún no llega, no se puede comprobar. */
export function checkProgress(value: unknown, on: unknown, today: string) {
  if ((value === null) !== (on === null))
    throw new PanelError("validation", "El avance necesita su porcentaje y su fecha.");
  if (on !== null && String(on) > today)
    throw new PanelError("validation", "La fecha del avance no puede ser futura.");
}

/** De dónde sale el punto y cuándo se comprobó. Si no se movió, conserva lo que tenía. */
function placed(values: Record<string, unknown>, current?: Record<string, unknown>) {
  if (values["latitude"] === null || values["longitude"] === null)
    return { location_source: null, location_verified_on: null };
  const moved =
    values["latitude"] !== current?.["latitude"] || values["longitude"] !== current?.["longitude"];
  return {
    location_source:
      (!moved && current?.["location_source"]) || "Punto comprobado por el equipo de NexoCiudad",
    location_verified_on:
      (!moved && current?.["location_verified_on"]) ||
      (values["verified_on"] ?? toLimaInput(new Date().toISOString()).slice(0, 10)),
  };
}

/** Nadie es «el mejor» sin pruebas: ni en la ficha ni en un anuncio. */
function noSuperlatives(...texts: unknown[]) {
  if (
    texts.some((text) => /\b(el|la|los|las) mejor(es)?\b|n[úu]mero (uno|1)\b/i.test(String(text)))
  )
    throw new PanelError(
      "validation",
      "Quita «el mejor» o «número uno»: no podemos afirmarlo sin pruebas.",
    );
}

/** «-9.93, -76.24» por línea → [[-9.93, -76.24], …]. Vacío es null. */
export function readRoute(text: string): number[][] | null {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return null;
  const points = lines.map((line) => line.split(/[,;\s]+/).map(Number));
  if (lines.length < 2 || points.some((point) => point.length !== 2 || point.some(Number.isNaN))) {
    throw new PanelError(
      "validation",
      "El trazado necesita al menos dos puntos, uno por línea, como «-9.93062, -76.24223».",
    );
  }
  return points;
}

/** «Feria del Libro» → «feria-del-libro-x7k2». El sufijo evita choques entre títulos iguales. */
export function makeSlug(title: string): string {
  const base = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
  const suffix = crypto.randomUUID().slice(0, 6);
  return base ? `${base}-${suffix}` : suffix;
}

type PublicationInsert = Database["public"]["Tables"]["publications"]["Insert"];

export async function createContent(
  type: ContentType,
  userId: string,
  values: Record<string, unknown>,
): Promise<string> {
  const title = String(values[contentTypes[type].titleColumn] ?? "");
  const row = await unwrap(
    table(type)
      .insert({ ...values, slug: makeSlug(title), created_by: userId } as PublicationInsert)
      .select("id")
      .single(),
  );
  return row.id;
}

/** Guarda solo si nadie más cambió la fila desde que se abrió. */
export async function saveContent(
  type: ContentType,
  current: ContentDetail,
  values: Record<string, unknown>,
): Promise<void> {
  const { data, error, status } = await table(type)
    .update(values as Partial<PublicationInsert>)
    .eq("id", current.id)
    .eq("updated_at", current.updated_at)
    .select("id");
  if (error) throw toPanelError({ ...error, status });
  if (data.length === 0) {
    throw new PanelError(
      "missing",
      "No se guardó: otra persona lo cambió o tu rol ya no lo permite. Copia tu texto y recarga la página.",
    );
  }
}

export function changeStatus(
  type: ContentType,
  current: ContentDetail,
  status: EditorialStatus,
  extra: Record<string, unknown> = {},
) {
  return saveContent(type, current, { ...extra, status });
}

/** Otra fecha de la misma presentación: un borrador nuevo con los mismos datos. */
export function copyEvent(row: ContentDetail, userId: string, startsAt: string) {
  const skip = new Set(["starts_at", "ends_at", "confirmation", "change_note"]);
  const values: Record<string, unknown> = {};
  for (const field of contentTypes.events.fields as readonly ContentField[]) {
    if (!skip.has(field.name)) values[field.name] = row[field.name] ?? null;
  }
  values["image_alt"] = row["image_alt"] ?? null;
  const start = Date.parse(String(row["starts_at"]));
  const end = row["ends_at"] ? Date.parse(String(row["ends_at"])) : null;
  values["starts_at"] = startsAt;
  values["ends_at"] =
    end === null ? null : new Date(Date.parse(startsAt) + end - start).toISOString();
  values["confirmation"] = "pending_confirmation";
  return createContent("events", userId, values);
}
