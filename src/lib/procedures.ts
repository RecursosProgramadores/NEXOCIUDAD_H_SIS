// Trámites e instituciones: categorías, filtros, cercanía y ruta para llegar.
//
// NexoCiudad informa y orienta. No recibe documentos, pagos ni solicitudes oficiales. Lo que la
// fuente oficial no dice se muestra como tal: nunca se completa por suposición.
import type { CityItem, InstitutionInfo, Modality, ProcedureInfo } from "@/lib/city-content";
import type { Coordinates } from "@/lib/map-config";
import { normalizeText } from "@/lib/nexociudad-data";

export const NOT_STATED = "No indicado por la fuente oficial.";
export const LOCATION_PENDING = "Ubicación pendiente de verificación";

export const procedureTopics: Record<string, string> = {
  identidad: "Identidad y registros civiles",
  certificados: "Certificados",
  tributos: "Tributos",
  municipalidad: "Municipalidad",
  "mesa-de-partes": "Mesa de partes",
  licencias: "Licencias",
  empleo: "Empleo",
  salud: "Salud",
  educacion: "Educación",
  justicia: "Justicia",
  seguridad: "Seguridad",
  transporte: "Transporte",
  "programas-sociales": "Programas sociales",
  "agua-servicios": "Agua y servicios",
  reclamos: "Reclamos",
  transparencia: "Transparencia",
  citas: "Citas institucionales",
};
const topicOrder = Object.keys(procedureTopics);

export const modalityNames: Record<Modality, string> = {
  online: "En línea",
  presencial: "Presencial",
  mixta: "En línea o presencial",
};

export type Institution = CityItem & { institution: InstitutionInfo };
export type Procedure = CityItem & { procedure: ProcedureInfo };
const isInstitution = (item: CityItem): item is Institution => item.institution !== undefined;
const isProcedure = (item: CityItem): item is Procedure => item.procedure !== undefined;

export const LAST = 100;

/** Todo lo publicado: primero las instituciones destacadas y los trámites en orden de categoría. */
export function splitDirectory(items: CityItem[]) {
  const byTitle = (a: CityItem, b: CityItem) => a.title.localeCompare(b.title, "es");
  return {
    institutions: items
      .filter(isInstitution)
      .sort(
        (a, b) =>
          (a.institution.featured ?? LAST) - (b.institution.featured ?? LAST) || byTitle(a, b),
      ),
    procedures: items
      .filter(isProcedure)
      .sort(
        (a, b) =>
          topicOrder.indexOf(a.procedure.topic) - topicOrder.indexOf(b.procedure.topic) ||
          byTitle(a, b),
      ),
  };
}

export type ProcedureFilters = {
  /** Categoría del trámite. */
  tema?: string | undefined;
  /** Slug del distrito. */
  distrito?: string | undefined;
  /** Slug de la institución. */
  institucion?: string | undefined;
};

const matches = (parts: (string | null | undefined)[], query: string) => {
  const text = normalizeText(parts.filter(Boolean).join(" "));
  return normalizeText(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
};

export const proceduresOf = (procedures: Procedure[], institution: string) =>
  procedures.filter(({ procedure }) => procedure.institution?.slug === institution);

export function filterProcedures(
  procedures: Procedure[],
  { tema, distrito, institucion }: ProcedureFilters,
  query: string,
) {
  return procedures.filter((item) => {
    const { procedure } = item;
    return (
      (!tema || procedure.topic === tema) &&
      (!institucion || procedure.institution?.slug === institucion) &&
      // Lo que se hace por internet sirve desde cualquier distrito.
      (!distrito ||
        procedure.institution?.districtSlug === distrito ||
        procedure.modality === "online" ||
        procedure.modality === "mixta") &&
      matches(
        [
          item.title,
          item.summary,
          procedure.institution?.name,
          procedureTopics[procedure.topic],
          ...procedure.requirements,
        ],
        query,
      )
    );
  });
}

/** Una institución también aparece al buscar por uno de sus trámites. */
export function filterInstitutions(
  institutions: Institution[],
  procedures: Procedure[],
  { tema, distrito, institucion }: ProcedureFilters,
  query: string,
) {
  return institutions.filter((item) => {
    const own = proceduresOf(procedures, item.ref);
    return (
      (!distrito || item.institution.districtSlug === distrito) &&
      (!institucion || item.ref === institucion) &&
      (!tema || own.some(({ procedure }) => procedure.topic === tema)) &&
      matches(
        [
          item.title,
          item.kind,
          item.summary,
          item.district,
          item.institution.address,
          ...item.institution.services,
          ...own.map(({ title }) => title),
        ],
        query,
      )
    );
  });
}

/** Metros en línea recta. */
export function distance([lat1, lon1]: Coordinates, [lat2, lon2]: Coordinates) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a));
}

export const distanceLabel = (meters: number) =>
  meters < 950
    ? `a unos ${Math.max(50, Math.round(meters / 50) * 50)} m`
    : `a unos ${(meters / 1000).toFixed(1).replace(".", ",")} km`;

/** Las más cercanas con punto comprobado. Se calcula aquí: la posición no se envía ni se guarda. */
export function nearest<T extends CityItem>(items: T[], from: Coordinates, limit = 3) {
  return items
    .flatMap((item) => (item.point ? [{ item, meters: distance(from, item.point) }] : []))
    .sort((a, b) => a.meters - b.meters)
    .slice(0, limit);
}

/**
 * Ruta en el mapa del teléfono o del navegador. Solo lleva el destino: el punto de partida lo elige
 * la persona allí. Es un enlace, sin clave ni conexión desde NexoCiudad.
 */
export const directionsUrl = ([latitude, longitude]: Coordinates) =>
  `https://www.google.com/maps/dir/?api=1&destination=${latitude}%2C${longitude}`;
