// Avisos del menú del panel. Salen de la base, con las mismas reglas que cada bandeja, y no cuentan
// lo marcado como prueba. Lo que no se pudo leer no se muestra: nunca se convierte en un cero.
import { queryOptions, useQuery } from "@tanstack/react-query";

import { getSupabase } from "@/lib/supabase";

import { toPanelError, unwrap } from "./errors";
import { openJobReportsQuery } from "./jobs";
import { openMessagesQuery } from "./messages";
import { canOpen, type PanelModule, type Role } from "./permissions";
import { openReportsQuery } from "./reports";
import { openProposalsQuery } from "./source-review";

export type NavMark = {
  count: number;
  /** «3 pendientes». Siempre acompaña al número. */
  text: string;
  /** `todo` espera a alguien; `info` solo describe. */
  tone: "todo" | "info";
  /** Dónde se atiende. */
  search?: Record<string, string>;
};
export type NavMarks = Partial<Record<PanelModule, NavMark[]>>;

export const marksText = (marks: readonly NavMark[]) => marks.map(({ text }) => text).join(", ");

const refetchInterval = 60_000;

export type ReviewRows = {
  publications: Record<"incident_type" | "power_type" | "work_type" | "alert_type", unknown>[];
  events: { event_type: unknown }[];
  groups: unknown[];
  services: Record<"procedure_topic" | "transport_type" | "education_type", unknown>[];
  places: { place_type: string | null; education_kind: unknown; topics: string[] | null }[];
  promotions: unknown[];
  jobs: unknown[];
};

const ownModule = ["health", "institution", "commerce", "transport"];

/** Reparte lo que está en revisión entre los módulos, igual que sus listados. */
export function countReviews(rows: ReviewRows): Partial<Record<PanelModule, number>> {
  const { publications, events, services, places } = rows;
  const placesOf = (type: string) => places.filter((row) => row.place_type === type).length;
  return {
    publications: publications.filter(
      (row) => !row.incident_type && !row.power_type && !row.work_type && !row.alert_type,
    ).length,
    alerts: publications.filter((row) => row.alert_type).length,
    power: publications.filter((row) => row.power_type).length,
    works: publications.filter((row) => row.work_type).length,
    traffic:
      publications.filter((row) => row.incident_type).length +
      services.filter((row) => row.transport_type).length +
      placesOf("transport"),
    events: events.length,
    groups: rows.groups.length,
    services: services.filter(
      (row) => !row.procedure_topic && !row.transport_type && !row.education_type,
    ).length,
    procedures: services.filter((row) => row.procedure_topic).length + placesOf("institution"),
    education:
      services.filter((row) => row.education_type).length +
      places.filter((row) => row.education_kind).length,
    health: events.filter((row) => row.event_type === "salud").length + placesOf("health"),
    tourism: places.filter((row) => row.topics?.length).length,
    places: places.filter(
      (row) =>
        !row.topics?.length && !row.education_kind && !ownModule.includes(row.place_type ?? ""),
    ).length,
    commerce: placesOf("commerce") + rows.promotions.length,
    jobs: rows.jobs.length,
  };
}

const contentReviewQuery = queryOptions({
  queryKey: ["panel", "content", "in-review"],
  queryFn: async () => {
    const supabase = getSupabase();
    const [publications, events, groups, services, places, promotions, jobs] = await Promise.all([
      unwrap(
        supabase
          .from("publications")
          .select("incident_type,power_type,work_type,alert_type")
          .eq("status", "in_review")
          .eq("is_demo", false)
          .limit(1000),
      ),
      unwrap(
        supabase
          .from("events")
          .select("event_type")
          .eq("status", "in_review")
          .eq("is_demo", false)
          .limit(1000),
      ),
      unwrap(
        supabase
          .from("cultural_groups")
          .select("id")
          .eq("status", "in_review")
          .eq("is_demo", false)
          .limit(1000),
      ),
      unwrap(
        supabase
          .from("services")
          .select("procedure_topic,transport_type,education_type")
          .eq("status", "in_review")
          .eq("is_demo", false)
          .limit(1000),
      ),
      unwrap(
        supabase
          .from("places")
          .select("place_type,education_kind,topics")
          .eq("status", "in_review")
          .eq("is_demo", false)
          .limit(1000),
      ),
      unwrap(
        supabase
          .from("business_promotions")
          .select("id")
          .eq("status", "in_review")
          .eq("is_demo", false)
          .limit(1000),
      ),
      unwrap(
        supabase
          .from("job_opportunities")
          .select("id")
          .eq("status", "in_review")
          .eq("is_demo", false)
          .limit(1000),
      ),
    ]);
    return countReviews({ publications, events, groups, services, places, promotions, jobs });
  },
  refetchInterval,
});

/** Publicadas, activas según la fuente y sin vencer: la misma regla que la web pública. */
const activeAlertsQuery = queryOptions({
  queryKey: ["panel", "content", "active-alerts"],
  queryFn: async () => {
    const { count, error, status } = await getSupabase()
      .from("publications")
      .select("id", { count: "exact", head: true })
      .not("alert_type", "is", null)
      .eq("status", "published")
      .eq("alert_state", "active")
      .eq("is_demo", false)
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);
    if (error) throw toPanelError({ ...error, status });
    return count ?? 0;
  },
  refetchInterval,
});

const activeClosuresQuery = queryOptions({
  queryKey: ["panel", "closures", "active-count"],
  queryFn: async () => {
    const { count, error, status } = await getSupabase()
      .from("road_closures")
      .select("id", { count: "exact", head: true })
      .eq("status", "active")
      .gt("expires_at", new Date().toISOString());
    if (error) throw toPanelError({ ...error, status });
    return count ?? 0;
  },
  refetchInterval,
});

const newSourcesQuery = queryOptions({
  queryKey: ["panel", "sources", "new-count"],
  queryFn: async () => {
    const { count, error, status } = await getSupabase()
      .from("sources")
      .select("id", { count: "exact", head: true })
      .eq("status", "proposed");
    if (error) throw toPanelError({ ...error, status });
    return count ?? 0;
  },
  refetchInterval,
});

const mark = (
  count: number | undefined,
  one: string,
  many: string,
  tone: NavMark["tone"],
  search?: Record<string, string>,
): NavMark[] =>
  count
    ? [{ count, text: `${count} ${count === 1 ? one : many}`, tone, ...(search ? { search } : {}) }]
    : [];

/** Solo pregunta por los módulos que el rol puede abrir. */
export function useNavMarks(roles: readonly Role[]) {
  const can = (module: PanelModule) => canOpen(roles, module);
  const reports = useQuery({ ...openReportsQuery, enabled: can("reports") });
  const messages = useQuery({ ...openMessagesQuery, enabled: can("messages") });
  const closures = useQuery({ ...activeClosuresQuery, enabled: can("closures") });
  const content = useQuery({ ...contentReviewQuery, enabled: can("publications") });
  const alerts = useQuery({ ...activeAlertsQuery, enabled: can("alerts") });
  const jobReports = useQuery({ ...openJobReportsQuery, enabled: can("jobs") });
  const sources = useQuery({ ...newSourcesQuery, enabled: can("sources") });
  const proposals = useQuery({ ...openProposalsQuery, enabled: can("source_review") });

  const marks: NavMarks = {
    community: [
      ...mark(reports.data?.total, "pendiente", "pendientes", "todo"),
      ...mark(reports.data?.high, "de prioridad alta", "de prioridad alta", "info"),
    ],
    security: mark(reports.data?.security, "pendiente", "pendientes", "todo"),
    messages: mark(messages.data, "nuevo", "nuevos", "todo"),
    closures: mark(closures.data, "activo", "activos", "info"),
    sources: mark(sources.data, "nueva por habilitar", "nuevas por habilitar", "info"),
    source_review: mark(proposals.data, "pendiente", "pendientes", "todo"),
  };
  const review = { estado: "in_review" };
  for (const [module, count] of Object.entries(content.data ?? {})) {
    marks[module as PanelModule] = mark(count, "en revisión", "en revisión", "todo", review);
  }
  marks.alerts = [...(marks.alerts ?? []), ...mark(alerts.data, "activa", "activas", "info")];
  const reported = jobReports.data && Object.keys(jobReports.data).length;
  marks.jobs = [
    ...(marks.jobs ?? []),
    ...mark(reported, "con avisos del público", "con avisos del público", "todo"),
  ];

  const queries = [reports, messages, closures, content, alerts, jobReports, sources, proposals];
  return {
    marks,
    failed: queries.some((query) => query.isError),
    retry: () => queries.forEach((query) => query.isError && void query.refetch()),
  };
}

/**
 * Cuánto espera a alguien en estos módulos. Un reporte de Seguridad ya está en Comunidad: si se
 * suman los dos, cuenta una vez.
 */
export function todoTotal(modules: readonly PanelModule[], marks: NavMarks): number {
  const both = modules.includes("community") && modules.includes("security");
  return modules
    .filter((module) => !(both && module === "security"))
    .flatMap((module) => marks[module] ?? [])
    .reduce((sum, { count, tone }) => sum + (tone === "todo" ? count : 0), 0);
}
