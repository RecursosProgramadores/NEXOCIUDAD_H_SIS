// Gestión de participaciones ciudadanas. La interfaz ofrece solo lo que toca en cada caso; quien
// decide si se puede es `moderate_report` en la base.
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { participationKinds, type ParticipationKind } from "@/lib/community";
import { getSupabase } from "@/lib/supabase";

import type { Database } from "./database.types";
import { PanelError, unwrap } from "./errors";
import { hasRole, type Role } from "./permissions";
import type { Decision } from "./reports";

type Enums = Database["public"]["Enums"];
export type ReportStatus = Enums["report_status"];

const actionNames = [
  "approve",
  "publish",
  "closure",
  "refer",
  "start",
  "resolve",
  "edit_public",
  "request_review",
  "request_info",
  "assign",
  "set_priority",
  "duplicate",
  "reject",
  "expire",
] as const;
export type ReportAction = (typeof actionNames)[number];

/** Desde qué estados se admite cada decisión. Repite las reglas de la base. */
const from: Record<ReportAction, readonly ReportStatus[]> = {
  approve: ["pending", "in_review"],
  publish: ["verified", "referred"],
  closure: ["pending", "in_review", "verified"],
  refer: ["pending", "in_review", "verified"],
  start: ["verified", "published"],
  resolve: ["verified", "referred", "published", "in_progress"],
  edit_public: ["published", "in_progress", "resolved"],
  request_review: ["pending"],
  request_info: ["pending", "in_review"],
  assign: ["pending", "in_review", "verified", "referred", "published", "in_progress"],
  set_priority: ["pending", "in_review", "verified", "referred", "published", "in_progress"],
  duplicate: ["pending", "in_review", "verified"],
  reject: ["pending", "in_review", "verified"],
  expire: [
    "pending",
    "in_review",
    "verified",
    "referred",
    "published",
    "in_progress",
    "resolved",
    "rejected",
    "duplicate",
  ],
};
const verifierActions: readonly ReportAction[] = ["request_review", "approve", "request_info"];

export type ReportCase = {
  kind: string;
  status: ReportStatus;
  /** Con un cierre creado, el caso se gestiona desde el cierre. */
  road_closure_id: string | null;
  published_at: string | null;
};

export function availableActions(roles: readonly Role[], report: ReportCase): ReportAction[] {
  const leads = hasRole(roles, "admin", "moderator");
  const edits =
    leads || (hasRole(roles, "editor") && (report.kind === "idea" || report.kind === "notice"));
  const verifies = hasRole(roles, "verifier");
  return actionNames.filter((action) => {
    if (!from[action].includes(report.status)) return false;
    if (!edits && !(verifies && verifierActions.includes(action))) return false;
    if (action === "closure") {
      return leads && report.kind === "report" && report.road_closure_id === null;
    }
    if (action === "refer") {
      return leads && report.kind === "report" && report.road_closure_id === null;
    }
    if (action === "publish") {
      return report.kind !== "correction" && report.road_closure_id === null;
    }
    if (action === "edit_public") return report.published_at !== null;
    // Mientras hay un cierre publicado, levantarlo es lo que resuelve el caso.
    if (report.road_closure_id !== null && report.status === "published") {
      return action === "assign" || action === "set_priority";
    }
    return true;
  });
}

export type ModerationValues = {
  message?: string;
  title?: string;
  summary?: string;
  place?: string;
  response?: string;
  event_at?: string;
  latitude?: string;
  longitude?: string;
  location_verified?: boolean;
  assigned_to?: string;
  duplicate_of?: string;
  priority?: string;
  authority?: string;
};

export async function moderateReport(
  report: { id: string; updated_at: string },
  action: Exclude<ReportAction, "closure">,
  decision: Decision,
  values: ModerationValues = {},
) {
  await unwrap(
    getSupabase().rpc("moderate_report", {
      p_id: report.id,
      p_updated_at: report.updated_at,
      p_action: action,
      p_reason: decision.reason.trim(),
      p_values: values,
      ...(decision.comment?.trim() ? { p_comment: decision.comment.trim() } : {}),
      ...(decision.evidence?.trim() ? { p_evidence: decision.evidence.trim() } : {}),
    }),
  );
}

export const similarQuery = (id: string) =>
  queryOptions({
    queryKey: ["panel", "reports", "similar", id],
    queryFn: () => unwrap(getSupabase().rpc("find_similar_reports", { p_id: id })),
  });

export const assigneesQuery = (id: string) =>
  queryOptions({
    queryKey: ["panel", "reports", "assignees", id],
    queryFn: () => unwrap(getSupabase().rpc("get_report_assignees", { p_id: id })),
  });

export const messagesQuery = (id: string) =>
  queryOptions({
    queryKey: ["panel", "reports", "messages", id],
    queryFn: () =>
      unwrap(
        getSupabase()
          .from("report_messages")
          .select("id,from_team,author_id,body,created_at")
          .eq("report_id", id)
          .order("created_at"),
      ),
    refetchInterval: 60_000,
  });

export const topicsQuery = queryOptions({
  queryKey: ["panel", "report-topics"],
  queryFn: () =>
    unwrap(
      getSupabase().from("report_topics").select("slug,kind,label").order("kind").order("position"),
    ),
  staleTime: 5 * 60_000,
});

const stats = z.object({
  total: z.number(),
  awaiting_info: z.number(),
  by_status: z.record(z.number()),
  by_kind: z.record(z.number()),
});

export const communityStatsQuery = queryOptions({
  queryKey: ["panel", "reports", "stats"],
  queryFn: async () => {
    const parsed = stats.safeParse(await unwrap(getSupabase().rpc("get_community_stats")));
    if (!parsed.success) throw new PanelError("other", "Las cifras llegaron incompletas.");
    return parsed.data;
  },
  refetchInterval: 60_000,
});

export const isKind = (kind: string): kind is ParticipationKind =>
  (participationKinds as readonly string[]).includes(kind);
