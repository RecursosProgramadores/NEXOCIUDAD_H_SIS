// Educación y capacitación: oportunidades, instituciones y fuentes oficiales.
//
// NexoCiudad informa: no recibe postulaciones, documentos, pagos ni contraseñas. El estado de una
// oportunidad se calcula con sus fechas, así nunca se anuncia como abierta una que ya cerró.
import { z } from "zod";

import type { CityItem, TourismPhoto } from "@/lib/city-content";
import { normalizeText } from "@/lib/nexociudad-data";

export const EDUCATION = "educacion";
export const EDUCATION_NOTICE =
  "Verifica los requisitos directamente con la institución responsable.";

export const educationTypes: Record<string, string> = {
  convocatoria: "Convocatoria educativa",
  beca: "Beca o crédito educativo",
  "admision-universidad": "Admisión a universidad",
  "admision-instituto": "Admisión a instituto",
  curso: "Curso o capacitación",
  taller: "Taller gratuito",
  docentes: "Programa para docentes",
  jovenes: "Programa para jóvenes",
  adultos: "Programa para adultos",
  concurso: "Concurso académico",
  feria: "Feria educativa",
  material: "Material educativo oficial",
  "formacion-laboral": "Formación laboral",
};
/** Lo que va en «Cursos y capacitaciones». El resto va en «Becas y oportunidades». */
const courseTypes = new Set([
  "curso",
  "taller",
  "docentes",
  "jovenes",
  "adultos",
  "material",
  "formacion-laboral",
]);
export const educationLevels: Record<string, string> = {
  todos: "Todos los niveles",
  "inicial-primaria": "Inicial y primaria",
  secundaria: "Secundaria",
  tecnico: "Técnico",
  universitario: "Universitario",
  posgrado: "Posgrado",
};
export const educationModalities = {
  presencial: "Presencial",
  online: "Virtual",
  mixta: "Híbrida",
} as const;
export type EducationModality = keyof typeof educationModalities;
export const schoolKinds: Record<string, string> = {
  universidad: "Universidad",
  instituto: "Instituto",
  colegio: "Colegio",
  cetpro: "CETPRO",
  "centro-formacion": "Centro de formación",
  gestion: "Gestión educativa",
};
export const educationStatuses = {
  vigente: "Vigente",
  proxima: "Próxima",
  "por-confirmar": "Por confirmar",
  cerrada: "Cerrada",
} as const;
export type EducationStatus = keyof typeof educationStatuses;
export const closingRanges = { semana: "Cierra en 7 días", mes: "Cierra en 30 días" } as const;
export type ClosingRange = keyof typeof closingRanges;
const rangeDays: Record<ClosingRange, number> = { semana: 7, mes: 30 };
const DAY = 86_400_000;
/** «Cierran pronto». */
const SOON_DAYS = 15;

export type EducationInfo = {
  type: string;
  level: string;
  institution: string;
  /** Ficha de la institución, si está publicada. */
  place: { slug: string; name: string; address: string | null } | null;
  audience: string | null;
  requirements: string[];
  modality: EducationModality | null;
  opensAt: string | null;
  closesAt: string | null;
  /** Exámenes, resultados u otras fechas que da la fuente. */
  dates: string | null;
  venue: string | null;
  coverage: string | null;
  cost: string | null;
  /** Dónde inscribirse o informarse. Siempre fuera de NexoCiudad. */
  officialUrl: string;
  verifiedOn: string | null;
};
export type SchoolInfo = {
  kind: string;
  address: string | null;
  hours: string | null;
  phone: string | null;
  phoneHref: string | undefined;
  officialUrl: string | null;
  verifiedOn: string | null;
  image: TourismPhoto | null;
};
export type Opportunity = CityItem & { education: EducationInfo };

export function educationStatus(
  { opensAt, closesAt }: Pick<EducationInfo, "opensAt" | "closesAt">,
  now: number,
): EducationStatus {
  if (closesAt && Date.parse(closesAt) <= now) return "cerrada";
  if (opensAt && Date.parse(opensAt) > now) return "proxima";
  return closesAt ? "vigente" : "por-confirmar";
}

/** Los datos de una institución educativa, sea lugar educativo o entidad del directorio de Trámites. */
export function schoolOf(item: CityItem): (SchoolInfo & { label: string }) | null {
  if (item.school)
    return { ...item.school, label: schoolKinds[item.school.kind] ?? "Institución educativa" };
  if (item.institution?.type !== "educacion") return null;
  const { address, hours, phone, phoneHref, officialUrl, verifiedOn, image } = item.institution;
  return {
    kind: "gestion",
    label: "Gestión educativa",
    address,
    hours,
    phone,
    phoneHref,
    officialUrl,
    verifiedOn,
    image,
  };
}

const slug = z
  .string()
  .regex(/^[a-z0-9-]{1,120}$/)
  .optional()
  .catch(undefined);
/** Filtros propios de Educación, que van en la dirección para poder compartirlos. */
export const educationSearchSchema = z.object({
  nivel: slug,
  formato: z.enum(["presencial", "online", "mixta"]).optional().catch(undefined),
  entidad: slug,
  vigencia: z.enum(["vigente", "proxima", "por-confirmar", "cerrada"]).optional().catch(undefined),
  cierre: z.enum(["semana", "mes"]).optional().catch(undefined),
});
export type EducationFilters = z.output<typeof educationSearchSchema> & {
  tema?: string | undefined;
  distrito?: string | undefined;
};

export const toSlug = (name: string) =>
  normalizeText(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const closing = (item: Opportunity) =>
  item.education.closesAt ? Date.parse(item.education.closesAt) : Infinity;

export function splitEducation(items: CityItem[]) {
  return {
    opportunities: items
      .filter((item): item is Opportunity => item.education !== undefined)
      .sort((a, b) => closing(a) - closing(b) || a.title.localeCompare(b.title, "es")),
    schools: items.filter((item) => schoolOf(item) !== null),
  };
}

export function matchesOpportunity(
  item: Opportunity,
  filters: EducationFilters,
  query: string,
  now: number,
): boolean {
  const { education } = item;
  const status = educationStatus(education, now);
  // Lo de alcance regional o nacional vale en cualquier distrito.
  if (filters.distrito && item.district && toSlug(item.district) !== filters.distrito) return false;
  if (filters.tema && education.type !== filters.tema) return false;
  if (filters.nivel && education.level !== filters.nivel && education.level !== "todos")
    return false;
  if (filters.formato && education.modality !== filters.formato) return false;
  if (filters.entidad && toSlug(education.institution) !== filters.entidad) return false;
  if (filters.vigencia && status !== filters.vigencia) return false;
  if (
    filters.cierre &&
    (status === "cerrada" || closing(item) > now + rangeDays[filters.cierre] * DAY)
  )
    return false;
  return normalizeText(
    [
      item.title,
      item.summary,
      education.institution,
      education.audience,
      educationTypes[education.type],
      educationLevels[education.level],
    ].join(" "),
  ).includes(normalizeText(query.trim()));
}

export const matchesSchool = (item: CityItem, filters: EducationFilters, query: string) =>
  (!filters.distrito || (item.district !== null && toSlug(item.district) === filters.distrito)) &&
  normalizeText([item.title, item.summary, schoolOf(item)?.label].join(" ")).includes(
    normalizeText(query.trim()),
  );

/** Cada oportunidad sale en una sola sección. */
export function groupOpportunities(items: Opportunity[], now: number) {
  const groups = {
    soon: [] as Opportunity[],
    chances: [] as Opportunity[],
    courses: [] as Opportunity[],
    closed: [] as Opportunity[],
  };
  for (const item of items) {
    const status = educationStatus(item.education, now);
    if (status === "cerrada") groups.closed.push(item);
    else if (status === "vigente" && closing(item) <= now + SOON_DAYS * DAY) groups.soon.push(item);
    else groups[courseTypes.has(item.education.type) ? "courses" : "chances"].push(item);
  }
  return groups;
}

/** Dónde buscar directamente. Enlaces revisados el 22 de diciembre de 2026. */
export const educationLinks: { name: string; use: string; url: string }[] = [
  {
    name: "PRONABEC",
    use: "Becas y créditos educativos del Estado",
    url: "https://www.gob.pe/pronabec",
  },
  {
    name: "DRE Huánuco: convocatorias",
    use: "Procesos de la Dirección Regional de Educación",
    url: "https://www.convocatoria.drehuanuco.gob.pe/",
  },
  {
    name: "UGEL Huánuco",
    use: "Comunicados y servicios para colegios",
    url: "https://ugelhuanuco.gob.pe/",
  },
  { name: "MINEDU", use: "Programas y trámites del ministerio", url: "https://www.gob.pe/minedu" },
  {
    name: "ESCALE",
    use: "Buscar colegios e institutos registrados",
    url: "https://escale.minedu.gob.pe/",
  },
  {
    name: "SUNEDU",
    use: "Universidades con licencia y grados",
    url: "https://www.gob.pe/sunedu",
  },
  {
    name: "PerúEduca",
    use: "Cursos y materiales para docentes y estudiantes",
    url: "https://www.perueduca.pe/",
  },
  { name: "SENATI", use: "Carreras técnicas y admisión", url: "https://www.senati.edu.pe/" },
  {
    name: "SINEACE",
    use: "Acreditación y certificación de competencias",
    url: "https://www.gob.pe/sineace",
  },
];
