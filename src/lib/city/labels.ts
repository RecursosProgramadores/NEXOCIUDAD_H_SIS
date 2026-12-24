// Nombres con los que se presenta cada contenido.
import type { CityItem } from "@/lib/city-item";

export const itemKey = (item: CityItem) => `${item.type}-${item.ref}`;

export const verificationLabels = {
  unverified: "Sin verificar",
  verified: "Verificado",
  official: "Fuente oficial",
};

/** «Sin verificar» junto a «Verificado el…» se contradice: aquí solo se distingue si la fuente es oficial. */
export const sourceLabel = (item: CityItem) =>
  item.tag === verificationLabels.official ? "Fuente oficial" : "Fuente";
export const kindLabels = {
  editorial: "Editorial",
  community: "Comunidad",
  agenda: "Agenda",
  guide: "Guía",
};
/** Nombre de cada tipo de lugar y el tema en el que aparece. */
export const facilityNames: Record<string, string> = {
  hospital: "Hospital",
  policlinico: "Policlínico",
  "centro-salud": "Centro de salud",
  "salud-mental": "Centro de salud mental",
  "puesto-salud": "Puesto de salud",
  consultorio: "Consultorio",
  farmacia: "Farmacia",
};
export const institutionNames: Record<string, string> = {
  municipalidad: "Municipalidad",
  "gobierno-regional": "Gobierno regional",
  registros: "Registros e identidad",
  tributos: "Tributos",
  salud: "Salud",
  educacion: "Educación",
  trabajo: "Trabajo",
  seguridad: "Seguridad",
  justicia: "Justicia",
  "servicios-basicos": "Agua y electricidad",
  banco: "Banco",
  atencion: "Atención al ciudadano",
  otro: "Institución",
};
export const placeTypes: Record<string, { label: string; category: string }> = {
  institution: { label: "Institución", category: "tramites" },
  education: { label: "Educación", category: "educacion" },
  culture: { label: "Cultura", category: "turismo" },
  tourism: { label: "Turismo", category: "turismo" },
  commerce: { label: "Comercio", category: "comercio" },
  transport: { label: "Transporte", category: "transito" },
  public_space: { label: "Espacio público", category: "turismo" },
};
export const otherPlace = { label: "Lugar", category: "turismo" };
