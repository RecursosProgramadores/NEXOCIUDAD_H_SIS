import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { DAY, HOUR, toLimaDay } from "@/lib/lima-time";
import { getApiConfig, request, requireConfig } from "@/lib/nexociudad-api";
import { normalizeText } from "@/lib/nexociudad-data";

export const NOT_STATED = "No indicado por la fuente";

export const jobKinds = {
  employment: "Empleo",
  cas: "Convocatoria CAS",
  internship: "Prácticas",
  contest: "Concurso público",
  fair: "Feria laboral",
  training: "Capacitación",
} as const;
export const jobSectors = { public: "Público", private: "Privado" } as const;
export const jobModalities = { onsite: "Presencial", hybrid: "Híbrida", remote: "Remota" } as const;

export const jobValidities = {
  active: "Vigente",
  closing_soon: "Vence pronto",
  expired: "Vencida",
  unknown: "Sin fecha de cierre",
} as const;
export type JobValidity = keyof typeof jobValidities;

const SOON = 72 * HOUR;

/** La misma regla que `public.validity` en la base: «vence pronto» son las últimas 72 horas. */
export function jobValidity(
  job: { closes_at: string | null; expired_at: string | null },
  now = Date.now(),
): JobValidity {
  if (job.expired_at) return "expired";
  if (!job.closes_at) return "unknown";
  const left = Date.parse(job.closes_at) - now;
  if (left <= 0) return "expired";
  return left <= SOON ? "closing_soon" : "active";
}

const keys = <T extends Record<string, string>>(labels: T) =>
  z.enum(Object.keys(labels) as [keyof T & string, ...(keyof T & string)[]]);

const jobRow = z.object({
  slug: z.string(),
  external_id: z.string().nullable(),
  title: z.string(),
  employer: z.string(),
  kind: keys(jobKinds),
  sector: keys(jobSectors),
  summary: z.string(),
  requirements: z.array(z.string()),
  education: z.string().nullable(),
  experience: z.string().nullable(),
  modality: keys(jobModalities).nullable(),
  salary: z.string().nullable(),
  contract_type: z.string().nullable(),
  vacancies: z.number().nullable(),
  posted_on: z.string().nullable(),
  closes_on: z.string().nullable(),
  closes_time: z.string().nullable(),
  closes_at: z.string().nullable(),
  source_url: z.string().url(),
  application_url: z.string().url(),
  verified_on: z.string().nullable(),
  featured_position: z.number().nullable(),
  expired_at: z.string().nullable(),
  published_at: z.string().nullable(),
  district: z
    .object({
      slug: z.string(),
      name: z.string(),
      province: z.object({ name: z.string() }).nullable(),
    })
    .nullable(),
  source: z.object({ name: z.string() }).nullable(),
});
export type Job = z.output<typeof jobRow>;

const columns = [
  ...Object.keys(jobRow.shape).filter((key) => key !== "district" && key !== "source"),
  "district:districts(slug,name,province:provinces(name))",
  "source:sources(name)",
].join(",");

/** Destacadas primero; después, lo que cierra antes. La base solo entrega lo publicado y vigente. */
export function fetchJobs(config = getApiConfig()): Promise<Job[]> {
  return request(
    requireConfig(config),
    `job_opportunities?select=${columns}&status=eq.published&order=featured_position.asc.nullslast,closes_at.asc.nullslast,published_at.desc&limit=500`,
    z.array(jobRow),
  );
}

export async function fetchJob(slug: string, config = getApiConfig()): Promise<Job | undefined> {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return undefined;
  const [job] = await request(
    requireConfig(config),
    `job_opportunities?select=${columns}&status=eq.published&slug=eq.${slug}&limit=1`,
    z.array(jobRow),
  );
  return job;
}

export const jobsQuery = queryOptions({
  queryKey: ["jobs"],
  queryFn: () => fetchJobs(),
  staleTime: 30_000,
  // Una convocatoria que vence desaparece sin recargar la página.
  refetchInterval: 2 * 60_000,
});

export type LoadedJobs = { items: Job[]; loadedAt: number } | undefined;

/** Para el `loader`: si la base falla, la página se muestra igual y avisa del fallo. */
export async function loadJobs(queryClient: QueryClient): Promise<LoadedJobs> {
  try {
    const items = await queryClient.ensureQueryData(jobsQuery);
    return { items, loadedAt: queryClient.getQueryState(["jobs"])?.dataUpdatedAt ?? 0 };
  } catch {
    return undefined;
  }
}

export const jobTabs = {
  todas: "Todas",
  estado: "Estado",
  privadas: "Privadas",
  practicas: "Prácticas",
  ferias: "Ferias",
  capacitacion: "Capacitación",
} as const;
export type JobTab = keyof typeof jobTabs;

const isJobOffer = (job: Job) => job.kind !== "fair" && job.kind !== "training";
const tabRules: Record<JobTab, (job: Job) => boolean> = {
  todas: () => true,
  estado: (job) => job.sector === "public" && isJobOffer(job),
  privadas: (job) => job.sector === "private" && isJobOffer(job),
  practicas: (job) => job.kind === "internship",
  ferias: (job) => job.kind === "fair",
  capacitacion: (job) => job.kind === "training",
};

/** Filtros de la página, que van en la dirección para poder compartirlos. */
export const jobSearchSchema = z.object({
  tipo: keys(jobTabs).optional().catch(undefined),
  distrito: z
    .string()
    .regex(/^[a-z0-9-]{1,80}$/)
    .optional()
    .catch(undefined),
  sector: keys(jobSectors).optional().catch(undefined),
  modalidad: keys(jobModalities).optional().catch(undefined),
});
export type JobFilters = z.output<typeof jobSearchSchema>;

export function filterJobs(jobs: Job[], filters: JobFilters, query = "", now = Date.now()): Job[] {
  const term = normalizeText(query);
  return jobs.filter(
    (job) =>
      jobValidity(job, now) !== "expired" &&
      tabRules[filters.tipo ?? "todas"](job) &&
      (!filters.distrito || job.district?.slug === filters.distrito) &&
      (!filters.sector || job.sector === filters.sector) &&
      (!filters.modalidad || job.modality === filters.modalidad) &&
      (!term || normalizeText(`${job.title} ${job.employer}`).includes(term)),
  );
}

/** Solo distritos con convocatorias publicadas. */
export function jobDistricts(jobs: Job[]) {
  const found = new Map(
    jobs.flatMap(({ district }) =>
      district ? [[district.slug, { value: district.slug, label: district.name }] as const] : [],
    ),
  );
  return [...found.values()].sort((a, b) => a.label.localeCompare(b.label, "es"));
}

/** «Huánuco, Huánuco» no aporta nada: la provincia solo sale si es distinta. */
export function jobPlace({ district }: Pick<Job, "district">): string {
  if (!district) return NOT_STATED;
  const province = district.province?.name;
  return [...new Set([district.name, province, "Huánuco"].filter(Boolean))].join(", ");
}

/** «Cierra hoy», «Cierra mañana», «Cierra en 5 días». */
export function closingPhrase(closesAt: string, now = Date.now()): string {
  if (Date.parse(closesAt) <= now) return "Cerrada";
  const day = (moment: string) => Date.parse(toLimaDay(moment)) / DAY;
  const days = Math.round(day(closesAt) - day(new Date(now).toISOString()));
  if (days <= 0) return "Cierra hoy";
  return days === 1 ? "Cierra mañana" : `Cierra en ${days} días`;
}

export const reportReasons = {
  expired: "Ya venció",
  broken_link: "El enlace no funciona",
  asks_payment: "Piden dinero",
  wrong_data: "Hay datos incorrectos",
  other: "Otro motivo",
} as const;

/** Aviso del público, sin datos de contacto. Repetir el envío con el mismo identificador no lo duplica. */
export function reportJob(
  input: { token: string; slug: string; reason: string; detail: string },
  config = getApiConfig(),
): Promise<boolean> {
  return request(requireConfig(config), "rpc/report_job", z.boolean(), {
    p_client_token: input.token,
    p_slug: input.slug,
    p_reason: input.reason,
    p_detail: input.detail,
  });
}
