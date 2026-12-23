import { queryOptions } from "@tanstack/react-query";

import { limaToday } from "@/lib/commerce";
import { getSupabase } from "@/lib/supabase";

import { toPanelError, unwrap } from "./errors";
import type { ReportDetail } from "./reports";

type Counted = PromiseLike<{
  count: number | null;
  error: { code?: string; message: string } | null;
  status: number;
}>;

async function total(query: Counted): Promise<number> {
  const { count, error, status } = await query;
  if (error) throw toPanelError({ ...error, status });
  return count ?? 0;
}

const head = { count: "exact", head: true } as const;

/** Totales reales de la base. No se miden visitas ni clics. */
export const commerceTotalsQuery = (readsRequests: boolean) =>
  queryOptions({
    queryKey: ["panel", "commerce", "totals", readsRequests],
    queryFn: async () => {
      const supabase = getSupabase();
      const today = limaToday();
      const soon = limaToday(Date.now() + 7 * 86_400_000);
      const places = () => supabase.from("places").select("id", head).eq("place_type", "commerce");
      const active = () =>
        supabase
          .from("business_promotions")
          .select("id", head)
          .eq("status", "published")
          .lte("starts_on", today)
          .gte("ends_on", today);
      const [published, review, sponsored, ending, requests] = await Promise.all([
        total(places().eq("status", "published")),
        total(places().eq("status", "in_review")),
        total(active()),
        total(active().lte("ends_on", soon)),
        readsRequests
          ? total(
              supabase
                .from("citizen_reports")
                .select("id", head)
                .eq("topic", "aviso-negocio")
                .eq("status", "pending"),
            )
          : null,
      ]);
      return { published, review, sponsored, ending, requests };
    },
  });

export const placePromotionsQuery = (placeId: string) =>
  queryOptions({
    queryKey: ["panel", "commerce", "promotions", placeId],
    queryFn: () =>
      unwrap(
        getSupabase()
          .from("business_promotions")
          .select("id,title,status,starts_on,ends_on")
          .eq("place_id", placeId)
          .order("ends_on", { ascending: false })
          .limit(50),
      ),
  });

export type BusinessContact = { name: string; phone: string };

/** Dato personal: se pide solo cuando alguien pulsa «Ver contacto». No se guarda en caché. */
export function fetchBusinessContact(placeId: string): Promise<BusinessContact | null> {
  return unwrap(
    getSupabase()
      .from("business_contacts")
      .select("name,phone")
      .eq("place_id", placeId)
      .maybeSingle(),
  );
}

export async function saveBusinessContact(placeId: string, contact: BusinessContact) {
  const { error, status } = await getSupabase()
    .from("business_contacts")
    .upsert({ place_id: placeId, ...contact });
  if (error) throw toPanelError({ ...error, status });
}

export const isBusinessRequest = (details: unknown): details is Record<string, unknown> =>
  typeof details === "object" && details !== null && "business_name" in details;

/** Lo que trae la solicitud, listo para revisar en el formulario. Nada se da por comprobado. */
export function requestDefaults(
  report: Pick<ReportDetail, "details" | "description" | "district">,
  districts: { id: string; name: string }[],
): Record<string, unknown> {
  if (!isBusinessRequest(report.details)) return {};
  const details = report.details;
  return {
    name: details["business_name"],
    business_type: details["business_type"],
    business_mode: "local",
    summary: report.description,
    district_id: districts.find(({ name }) => name === report.district.name)?.id,
    address: details["address"],
    phone: details["phone"],
    whatsapp: details["whatsapp"],
    opening_hours: details["opening_hours"],
    social_url: details["social_url"],
  };
}
