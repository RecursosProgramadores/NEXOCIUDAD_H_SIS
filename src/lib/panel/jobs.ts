import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { jobModalities, jobSectors, jobValidity, type JobValidity } from "@/lib/jobs";
import { getSupabase } from "@/lib/supabase";

import type { Database, Json } from "./database.types";
import { PanelError, toPanelError, unwrap } from "./errors";
import { allowedTransitions, type EditorialStatus, type Role } from "./permissions";
import { cleanSearch, PAGE_SIZE } from "./reports";

type JobUpdate = Database["public"]["Tables"]["job_opportunities"]["Update"];

const optionalId = z.string().uuid().optional().catch(undefined);
const keyOf = (labels: Record<string, string>) =>
  z
    .string()
    .refine((value) => value in labels)
    .optional()
    .catch(undefined);

export const jobFiltersSchema = z.object({
  estado: z
    .enum(["draft", "in_review", "approved", "published", "archived", "todos"])
    .catch("todos")
    .default("todos"),
  fuente: optionalId,
  distrito: optionalId,
  sector: keyOf(jobSectors),
  modalidad: keyOf(jobModalities),
  avisos: z.literal(true).optional().catch(undefined),
  q: z.string().max(80).optional().catch(undefined),
  pagina: z.number().int().min(1).max(5000).catch(1).default(1),
});
export type JobPanelFilters = z.output<typeof jobFiltersSchema>;

/** Avisos del público sin atender, por convocatoria. */
export const openJobReportsQuery = queryOptions({
  queryKey: ["panel", "jobs", "open-reports"],
  queryFn: async () => {
    const rows = await unwrap(
      getSupabase().from("job_reports").select("job_id").is("resolved_at", null).limit(1000),
    );
    const counts: Record<string, number> = {};
    for (const { job_id } of rows) counts[job_id] = (counts[job_id] ?? 0) + 1;
    return counts;
  },
  refetchInterval: 60_000,
});

export const jobListQuery = (filters: JobPanelFilters, reported: string[] | undefined) =>
  queryOptions({
    queryKey: ["panel", "jobs", "list", filters, filters.avisos ? reported : null],
    queryFn: async () => {
      let query = getSupabase()
        .from("job_opportunities")
        .select(
          "id,title,employer,kind,sector,status,is_demo,closes_at,expired_at,created_at,reviewed_at,reviewed_by,featured_position,source:sources(name,status),district:districts(name)",
          { count: "exact" },
        );
      if (filters.estado !== "todos") query = query.eq("status", filters.estado);
      if (filters.fuente) query = query.eq("source_id", filters.fuente);
      if (filters.distrito) query = query.eq("district_id", filters.distrito);
      if (filters.sector) query = query.eq("sector", filters.sector);
      if (filters.modalidad) query = query.eq("modality", filters.modalidad);
      if (filters.avisos) query = query.in("id", reported ?? []);
      const text = cleanSearch(filters.q ?? "");
      if (text) query = query.or(`title.ilike."%${text}%",employer.ilike."%${text}%"`);
      const first = (filters.pagina - 1) * PAGE_SIZE;
      const { data, error, count, status } = await query
        .order("featured_position", { nullsFirst: false })
        .order("created_at", { ascending: false })
        .order("id")
        .range(first, first + PAGE_SIZE - 1);
      if (error?.code === "PGRST103") return { rows: [], total: count ?? 0 };
      if (error) throw toPanelError({ message: error.message, code: error.code, status });
      return { rows: data ?? [], total: count ?? 0 };
    },
  });

export const jobDetailQuery = (id: string) =>
  queryOptions({
    queryKey: ["panel", "jobs", "detail", id],
    queryFn: () =>
      unwrap(
        getSupabase()
          .from("job_opportunities")
          .select(
            "*,source:sources(name,url,status),capture:source_captures(requested_url,original_text,evidence)",
          )
          .eq("id", id)
          .single(),
      ),
  });
export type JobDetail = Awaited<
  ReturnType<NonNullable<ReturnType<typeof jobDetailQuery>["queryFn"]>>
>;

export const jobHistoryQuery = (id: string) =>
  queryOptions({
    queryKey: ["panel", "jobs", "history", id],
    queryFn: () =>
      unwrap(
        getSupabase()
          .from("job_history")
          .select("id,action,actor_id,note,checks,changed,created_at")
          .eq("job_id", id)
          .order("id", { ascending: false }),
      ),
  });

export const jobReportsQuery = (id: string) =>
  queryOptions({
    queryKey: ["panel", "jobs", "reports", id],
    queryFn: () =>
      unwrap(
        getSupabase()
          .from("job_reports")
          .select("id,reason,detail,created_at,resolved_at,resolved_by")
          .eq("job_id", id)
          .order("created_at", { ascending: false }),
      ),
  });

/** Las ocho comprobaciones que exige la base para aprobar. */
export const jobChecks = {
  url_works: "Abrí el enlace y funciona",
  institution_matches: "La institución o empresa coincide con la de la fuente",
  still_open: "Sigue vigente según la fuente",
  not_duplicate: "No está repetida",
  district_correct: "El distrito es correcto, o la fuente no lo indica",
  application_url_intact: "El enlace para postular es el original, sin cambios",
  no_suspicious_fees: "No pide pagos ni cobros sospechosos",
  no_extra_data: "No pide datos personales fuera de la fuente oficial",
} as const;

export const jobHistoryLabels: Record<string, string> = {
  create: "Registró",
  edit: "Editó",
  submit: "Envió a revisión",
  return: "Devolvió a borrador",
  approve: "Aprobó",
  reject: "Rechazó",
  publish: "Publicó",
  archive: "Archivó",
  expire: "Marcó como vencida",
  restore: "Recuperó como borrador",
  resolve_report: "Atendió un aviso",
};

export const jobFieldNames: Record<string, string> = {
  source_id: "fuente",
  external_id: "código",
  title: "título",
  employer: "institución o empresa",
  kind: "tipo",
  sector: "sector",
  summary: "descripción",
  requirements: "requisitos",
  education: "formación",
  experience: "experiencia",
  modality: "modalidad",
  district_id: "distrito",
  salary: "remuneración",
  contract_type: "contrato",
  vacancies: "vacantes",
  posted_on: "fecha de publicación",
  closes_on: "fecha de cierre",
  closes_time: "hora de cierre",
  source_url: "enlace de la convocatoria",
  application_url: "enlace para postular",
  verified_on: "última verificación",
  featured_position: "destacado",
  is_demo: "marca de prueba",
};

export type JobAction =
  "submit" | "return" | "approve" | "reject" | "publish" | "archive" | "expire" | "restore";

/** Pasos que esta persona puede dar. La base los vuelve a comprobar. */
export function jobActions(
  roles: readonly Role[],
  job: { status: EditorialStatus; closes_at: string | null; expired_at: string | null },
  isAuthor: boolean,
  validity: JobValidity = jobValidity(job),
): JobAction[] {
  const { status } = job;
  return allowedTransitions(roles, status, isAuthor).flatMap((next): JobAction[] => {
    if (next === "in_review") return ["submit"];
    if (next === "approved") return validity === "expired" ? [] : ["approve"];
    if (next === "published") return validity === "expired" ? [] : ["publish"];
    if (next === "draft") return [status === "archived" ? "restore" : "return"];
    if (status === "in_review") return ["reject"];
    return status === "draft" ? ["archive"] : ["expire", "archive"];
  });
}

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim() || null;

/** Lo que la fuente no indica viaja vacío, nunca con un valor supuesto. */
export function readJobForm(form: FormData) {
  const number = (name: string) => {
    const value = text(form, name);
    return value === null ? null : Number(value);
  };
  return {
    source_id: text(form, "source_id") ?? "",
    external_id: text(form, "external_id"),
    title: text(form, "title") ?? "",
    employer: text(form, "employer") ?? "",
    kind: text(form, "kind") ?? "",
    sector: text(form, "sector") ?? "",
    summary: text(form, "summary") ?? "",
    requirements: (text(form, "requirements") ?? "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
    education: text(form, "education"),
    experience: text(form, "experience"),
    modality: text(form, "modality"),
    district_id: text(form, "district_id"),
    salary: text(form, "salary"),
    contract_type: text(form, "contract_type"),
    vacancies: number("vacancies"),
    posted_on: text(form, "posted_on"),
    closes_on: text(form, "closes_on"),
    closes_time: text(form, "closes_time"),
    source_url: text(form, "source_url") ?? "",
    application_url: text(form, "application_url") ?? "",
    verified_on: text(form, "verified_on"),
    featured_position: number("featured_position"),
    is_demo: form.get("is_demo") === "on",
  } satisfies JobUpdate;
}
export type JobValues = ReturnType<typeof readJobForm>;

const registered = z.object({ id: z.string(), duplicate: z.boolean() });

/** Guarda el original y crea el borrador. Si ya existe una igual, devuelve cuál es. */
export async function registerJob(token: string, form: FormData) {
  const data = await unwrap(
    getSupabase().rpc("register_job", {
      p_token: token,
      p_values: readJobForm(form) as Json,
      p_original_text: text(form, "original_text") ?? "",
      p_notes: text(form, "notes") ?? "",
    }),
  );
  return registered.parse(data);
}

export async function saveJob(
  current: Pick<JobDetail, "id" | "updated_at">,
  values: JobValues,
): Promise<void> {
  const rows = await unwrap(
    getSupabase()
      .from("job_opportunities")
      .update(values)
      .eq("id", current.id)
      .eq("updated_at", current.updated_at)
      .select("id"),
  );
  if (rows.length === 0) {
    throw new PanelError(
      "missing",
      "No se guardó: otra persona la cambió o tu rol ya no lo permite. Copia tu texto y recarga la página.",
    );
  }
}

export function changeJobStatus(
  current: Pick<JobDetail, "id" | "updated_at">,
  action: JobAction,
  form: FormData,
) {
  return unwrap(
    getSupabase().rpc("change_job_status", {
      p_id: current.id,
      p_updated_at: current.updated_at,
      p_action: action,
      p_note: text(form, "note") ?? "",
      p_checks: form.getAll("checks").map(String),
    }),
  );
}

export async function resolveJobReport(id: string, note: string): Promise<void> {
  await unwrap(getSupabase().rpc("resolve_job_report", { p_id: id, p_note: note }));
}
