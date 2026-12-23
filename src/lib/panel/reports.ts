import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { participationKinds } from "@/lib/community";
import { getSupabase } from "@/lib/supabase";

import { toPanelError, unwrap } from "./errors";
import { limaDayEnd, limaDayStart } from "./format";

export const PAGE_SIZE = 20;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Filtros de la bandeja. Viven en la URL para poder compartir y volver atrás. */
export const reportFiltersSchema = z.object({
  estado: z
    .enum([
      "pending",
      "in_review",
      "verified",
      "referred",
      "published",
      "in_progress",
      "resolved",
      "rejected",
      "duplicate",
      "archived",
      "todos",
    ])
    .catch("pending")
    .default("pending"),
  distrito: z.string().uuid().optional().catch(undefined),
  clase: z.enum(participationKinds).optional().catch(undefined),
  tema: z
    .string()
    .regex(/^[a-z0-9-]{2,60}$/)
    .optional()
    .catch(undefined),
  /** Categoría general. La usa la página de cierres. */
  tipo: z.string().uuid().optional().catch(undefined),
  responsable: z.enum(["mio", "nadie"]).optional().catch(undefined),
  desde: day.optional().catch(undefined),
  hasta: day.optional().catch(undefined),
  q: z.string().max(80).optional().catch(undefined),
  orden: z.enum(["prioridad", "antiguos", "recientes"]).catch("prioridad").default("prioridad"),
  pagina: z.number().int().min(1).max(5000).catch(1).default(1),
});
export type ReportFilters = z.output<typeof reportFiltersSchema>;

/** Deja solo texto que no pueda alterar el filtro de la API ni actuar como comodín. */
export function cleanSearch(text: string): string {
  return text
    .replace(/[^\p{L}\p{N}\s.\-#°]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Bandeja a la que se limita la lista. */
export type ReportArea = "seguridad" | undefined;

export async function listReports(filters: ReportFilters, userId?: string, area?: ReportArea) {
  let query = getSupabase()
    .from("citizen_reports")
    .select(
      "id,kind,status,priority,assigned_to,awaiting_info,street_reference,created_at,is_test,images:citizen_report_images(status),district:districts!inner(name),category:categories!inner(short_title,icon),topic:report_topics(label)",
      { count: "exact" },
    );
  if (filters.estado !== "todos") query = query.eq("status", filters.estado);
  if (area) query = query.eq("category.slug", area);
  if (filters.distrito) query = query.eq("district_id", filters.distrito);
  if (filters.tipo) query = query.eq("category_id", filters.tipo);
  if (filters.clase) query = query.eq("kind", filters.clase);
  if (filters.tema) query = query.eq("topic", filters.tema);
  if (filters.responsable === "nadie") query = query.is("assigned_to", null);
  if (filters.responsable === "mio" && userId) query = query.eq("assigned_to", userId);
  if (filters.desde) query = query.gte("created_at", limaDayStart(filters.desde));
  if (filters.hasta) query = query.lte("created_at", limaDayEnd(filters.hasta));
  const text = cleanSearch(filters.q ?? "");
  if (text) query = query.or(`street_reference.ilike."%${text}%",description.ilike."%${text}%"`);
  if (filters.orden === "prioridad") query = query.order("priority");
  const first = (filters.pagina - 1) * PAGE_SIZE;
  const { data, error, count, status } = await query
    .order("created_at", { ascending: filters.orden !== "recientes" })
    .order("id")
    .range(first, first + PAGE_SIZE - 1);
  // 416: la página pedida ya no existe porque la bandeja se vació mientras tanto.
  if (error?.code === "PGRST103") return { rows: [], total: count ?? 0 };
  if (error) throw toPanelError({ ...error, status });
  return { rows: data ?? [], total: count ?? 0 };
}
export type ReportRow = Awaited<ReturnType<typeof listReports>>["rows"][number];

export const reportsQuery = (filters: ReportFilters, userId?: string, area?: ReportArea) =>
  queryOptions({
    queryKey: ["panel", "reports", "list", filters, userId ?? null, area ?? null],
    queryFn: () => listReports(filters, userId, area),
    refetchInterval: 60_000,
  });

/** Participaciones por revisar, sin contar las pruebas: igual que el Resumen. */
export const openReportsQuery = queryOptions({
  queryKey: ["panel", "reports", "open-count"],
  queryFn: async () => {
    const rows = await unwrap(
      getSupabase()
        .from("citizen_reports")
        .select("priority,category:categories(slug)")
        .eq("status", "pending")
        .eq("is_test", false)
        .limit(1000),
    );
    return {
      total: rows.length,
      high: rows.filter((row) => row.priority === 1).length,
      security: rows.filter((row) => row.category?.slug === "seguridad").length,
    };
  },
  refetchInterval: 60_000,
});

export const reportQuery = (id: string) =>
  queryOptions({
    queryKey: ["panel", "reports", "detail", id],
    queryFn: () =>
      unwrap(
        getSupabase()
          .from("citizen_reports")
          .select(
            "id,kind,status,priority,assigned_to,duplicate_of,awaiting_info,content_url,details,street_reference,description,latitude,longitude,occurred_at,created_at,updated_at,is_test,road_closure_id,public_slug,public_title,public_summary,public_place,public_response,public_event_at,public_latitude,public_longitude,published_at,referred_to,referred_at,district:districts!inner(name),category:categories!inner(slug,short_title,icon),topic:report_topics(label)",
          )
          .eq("id", id)
          .single(),
      ),
  });
export type ReportDetail = Awaited<
  ReturnType<NonNullable<ReturnType<typeof reportQuery>["queryFn"]>>
>;

/** El contacto se pide solo cuando alguien pulsa «Ver contacto». No se guarda en caché. */
export type ReportContact = { name: string | null; email: string | null; phone: string | null };
export function fetchContact(reportId: string): Promise<ReportContact | null> {
  return unwrap(
    getSupabase()
      .from("citizen_report_contacts")
      .select("name,email,phone")
      .eq("report_id", reportId)
      .maybeSingle(),
  );
}

export const historyQuery = (target: { reportId?: string; closureId?: string | null }) =>
  queryOptions({
    queryKey: ["panel", "history", target.reportId ?? null, target.closureId ?? null],
    queryFn: () => {
      const conditions = [
        target.reportId && `report_id.eq.${target.reportId}`,
        target.closureId && `road_closure_id.eq.${target.closureId}`,
      ].filter(Boolean);
      return unwrap(
        getSupabase()
          .from("report_reviews")
          .select(
            "id,action,reason,comment,evidence,details,reviewer_id,previous_status,new_status,previous_expires_at,new_expires_at,created_at",
          )
          .or(conditions.join(","))
          .order("created_at", { ascending: false }),
      );
    },
  });
export type HistoryRow = Awaited<
  ReturnType<NonNullable<ReturnType<typeof historyQuery>["queryFn"]>>
>[number];

export const teamQuery = queryOptions({
  queryKey: ["panel", "team"],
  queryFn: async () => {
    const team = await unwrap(getSupabase().rpc("get_team_names"));
    return new Map(team.map((person) => [person.id, person.display_name]));
  },
  staleTime: 5 * 60_000,
});

export const catalogsQuery = queryOptions({
  queryKey: ["panel", "catalogs"],
  queryFn: async () => {
    const supabase = getSupabase();
    const [districts, categories] = await Promise.all([
      unwrap(
        supabase.from("districts").select("id,slug,name").eq("is_active", true).order("position"),
      ),
      unwrap(
        supabase.from("categories").select("id,slug,short_title,accepts_reports").order("position"),
      ),
    ]);
    return { districts, categories };
  },
  staleTime: 5 * 60_000,
});

export type Decision = {
  reason: string;
  comment?: string | undefined;
  evidence?: string | undefined;
};

const withEvidence = (evidence: string | undefined) =>
  evidence?.trim() ? { p_evidence: evidence.trim() } : {};

export type ClosureInput = Decision & {
  street: string;
  publicReason: string;
  hours: number;
  location?: { latitude: number; longitude: number } | undefined;
};

export function approveAsClosure(id: string, input: ClosureInput): Promise<string> {
  return unwrap(
    getSupabase().rpc("approve_report_as_closure", {
      p_report_id: id,
      p_street: input.street.trim(),
      p_public_reason: input.publicReason.trim(),
      p_review_reason: input.reason.trim(),
      p_hours: input.hours,
      ...(input.location
        ? { p_latitude: input.location.latitude, p_longitude: input.location.longitude }
        : {}),
      ...withEvidence(input.evidence),
    }),
  );
}
