import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { getSupabase } from "@/lib/supabase";

import { unwrap } from "./errors";
import { dashboardPeriods } from "./filters";

const named = z.array(z.object({ name: z.string(), total: z.number() }));

/** Respuesta de get_dashboard. Las secciones ausentes son las que el rol no puede ver. */
export const dashboardSchema = z.object({
  generated_at: z.string(),
  since: z.string(),
  days: z.number(),
  reports: z
    .object({
      pending: z.number(),
      in_review: z.number(),
      oldest_open: z.string().nullable(),
      received: z.number(),
      approved: z.number(),
      rejected: z.number(),
      expired: z.number(),
      first_review_minutes: z.number().nullable(),
      first_review_count: z.number(),
      by_day: z.array(z.object({ day: z.string(), total: z.number() })),
      by_district: named,
      by_category: named,
    })
    .optional(),
  closures: z.object({ active: z.number(), expiring: z.number() }).optional(),
  content_in_review: z
    .object({ publications: z.number(), events: z.number(), services: z.number() })
    .optional(),
  captures: z.object({ pending: z.number(), failed: z.number() }).optional(),
  activity: z.array(
    z.object({
      id: z.number(),
      at: z.string(),
      action: z.string(),
      entity: z.string(),
      status: z.string().nullable(),
      actor: z.string().nullable(),
    }),
  ),
});
export type Dashboard = z.output<typeof dashboardSchema>;

export { dashboardPeriods };

export const dashboardQuery = (days: number) =>
  queryOptions({
    queryKey: ["panel", "dashboard", days],
    queryFn: async () =>
      dashboardSchema.parse(await unwrap(getSupabase().rpc("get_dashboard", { p_days: days }))),
    refetchInterval: 60_000,
  });
