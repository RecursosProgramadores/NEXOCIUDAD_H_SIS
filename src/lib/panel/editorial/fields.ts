// Campos y nombres que comparten varios formularios.
import type { ContentField } from "./types";

export const sourceFields: ContentField[] = [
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

export const prefixed = (section: string, names: Record<string, string>) =>
  Object.fromEntries(Object.entries(names).map(([key, name]) => [key, `${section}: ${name}`]));

export const mediaFields: ContentField[] = [
  {
    name: "image_url",
    label: "Imagen",
    kind: "image",
  },
  { name: "image_credit", label: "Autor de la imagen", kind: "text", min: 2, max: 200 },
  { name: "video_url", label: "Video de referencia (enlace https)", kind: "url" },
];

/** Lugar registrado: sitúa el contenido en el mapa cuando el lugar está publicado. */
export const placeField: ContentField = {
  name: "place_id",
  label: "Lugar registrado",
  kind: "place",
  help: "Opcional. Lo muestra en el mapa cuando ese lugar está publicado.",
};
