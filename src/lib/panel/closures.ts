import { queryOptions } from "@tanstack/react-query";

import { HOUR } from "@/lib/lima-time";
import { getSupabase } from "@/lib/supabase";

import { toPanelError, unwrap } from "./errors";
import { PAGE_SIZE, type Decision } from "./reports";

export const EXPIRING_HOURS = 6;

export type ClosureView = "activos" | "por-caducar" | "archivo";

async function listClosures(view: ClosureView, page: number) {
  const now = new Date();
  const soon = new Date(now.getTime() + EXPIRING_HOURS * HOUR).toISOString();
  let query = getSupabase()
    .from("road_closures")
    .select("id,street,reason,status,starts_at,expires_at,district:districts!inner(name)", {
      count: "exact",
    });
  // La fecha manda: un cierre vencido va al archivo aunque su estado aún diga «activo».
  if (view === "archivo") {
    query = query.or(`status.neq.active,expires_at.lte.${now.toISOString()}`);
  } else {
    query = query.eq("status", "active").gt("expires_at", now.toISOString());
    if (view === "por-caducar") query = query.lte("expires_at", soon);
  }
  const first = (page - 1) * PAGE_SIZE;
  const { data, error, count, status } = await query
    .order("expires_at", { ascending: view !== "archivo" })
    .range(first, first + PAGE_SIZE - 1);
  if (error?.code === "PGRST103") return { rows: [], total: count ?? 0 };
  if (error) throw toPanelError({ ...error, status });
  return { rows: data ?? [], total: count ?? 0 };
}
export type ClosureRow = Awaited<ReturnType<typeof listClosures>>["rows"][number];

export const closuresQuery = (view: ClosureView, page: number) =>
  queryOptions({
    queryKey: ["panel", "closures", "list", view, page],
    queryFn: () => listClosures(view, page),
    refetchInterval: 30_000,
  });

export const closureQuery = (id: string) =>
  queryOptions({
    queryKey: ["panel", "closures", "detail", id],
    queryFn: async () => {
      const supabase = getSupabase();
      const [closure, reports] = await Promise.all([
        unwrap(
          supabase
            .from("road_closures")
            .select(
              "id,street,reason,status,origin,latitude,longitude,starts_at,expires_at,district:districts!inner(name),source:sources(name)",
            )
            .eq("id", id)
            .single(),
        ),
        unwrap(supabase.from("citizen_reports").select("id,is_test").eq("road_closure_id", id)),
      ]);
      return { ...closure, reports };
    },
    refetchInterval: 30_000,
  });

export function renewClosure(id: string, hours: number, decision: Decision): Promise<string> {
  return unwrap(
    getSupabase().rpc("renew_road_closure", {
      p_closure_id: id,
      p_hours: hours,
      p_reason: decision.reason.trim(),
      ...(decision.evidence?.trim() ? { p_evidence: decision.evidence.trim() } : {}),
    }),
  );
}

export async function liftClosure(id: string, decision: Decision): Promise<void> {
  await unwrap(
    getSupabase().rpc("lift_road_closure", {
      p_closure_id: id,
      p_reason: decision.reason.trim(),
      ...(decision.evidence?.trim() ? { p_evidence: decision.evidence.trim() } : {}),
    }),
  );
}
