// Qué lee el panel. Los permisos los decide la base con RLS: aquí no se filtra por rol.
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { getSupabase } from "@/lib/supabase";
import { toPanelError, unwrap } from "../errors";
import { contentStatuses, PAGE_SIZE, type ContentFilters } from "../filters";
import { cleanSearch } from "../reports";
import { contentTypes } from "./registry";
import type { ContentType } from "./types";

/**
 * Turismo es una vista de `places` con más campos. Las tablas comparten columnas editoriales, pero TypeScript no puede operar sobre una unión
 * de tablas. Se tipa como una sola, y las filas se validan al leerlas.
 */
export const table = (type: ContentType) =>
  getSupabase().from(
    (["tourism", "facilities", "institutions", "businesses", "terminals", "schools"].includes(type)
      ? "places"
      : ["incidents", "power", "works", "alerts"].includes(type)
        ? "publications"
        : type === "procedures" || type === "transport" || type === "opportunities"
          ? "services"
          : type === "campaigns"
            ? "events"
            : type === "groups"
              ? "cultural_groups"
              : type === "promotions"
                ? "business_promotions"
                : type) as "publications",
  );

const listRow = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(contentStatuses),
  verification: z.enum(["unverified", "verified", "official"]),
  is_demo: z.boolean(),
  created_by: z.string().nullable(),
  updated_at: z.string(),
  expires_at: z.string().nullish(),
  starts_at: z.string().nullish(),
  confirmation: z.string().nullish(),
});
export type ContentRow = z.output<typeof listRow>;

/** Columnas que solo tienen algunos listados. */
const listExtra: Partial<Record<ContentType, string>> = {
  publications: ",expires_at",
  incidents: ",expires_at",
  power: ",expires_at",
  alerts: ",expires_at",
  opportunities: ",expires_at:closes_at",
  groups: ",confirmation",
  campaigns: ",expires_at:ends_at,starts_at",
  promotions: ",expires_at:ends_on,starts_at:starts_on",
};

export const contentListQuery = (type: ContentType, filters: ContentFilters) =>
  queryOptions({
    queryKey: ["panel", "content", type, "list", filters],
    queryFn: async () => {
      const { titleColumn } = contentTypes[type];
      let query = table(type).select(
        `id,title:${titleColumn},status,verification,is_demo,created_by,updated_at${listExtra[type] ?? ""}${filters.categoria ? ",category:categories!inner(slug)" : ""}`,
        { count: "exact" },
      );
      // Los lugares turísticos tienen su propio módulo.
      if (type === "places")
        query = query
          .eq("topics" as "slug", "{}")
          .not("place_type" as "slug", "in", "(health,institution,commerce,transport)")
          .is("education_kind" as "slug", null);
      if (type === "opportunities") query = query.not("education_type" as "slug", "is", null);
      if (type === "schools") query = query.not("education_kind" as "slug", "is", null);
      if (type === "publications")
        query = query
          .is("incident_type", null)
          .is("power_type" as "slug", null)
          .is("work_type" as "slug", null)
          .is("alert_type" as "slug", null);
      if (type === "power") query = query.not("power_type" as "slug", "is", null);
      if (type === "works") query = query.not("work_type" as "slug", "is", null);
      if (type === "alerts") query = query.not("alert_type" as "slug", "is", null);
      if (type === "incidents") query = query.not("incident_type", "is", null);
      if (type === "transport") query = query.not("transport_type" as "slug", "is", null);
      if (type === "terminals") query = query.eq("place_type" as "slug", "transport");
      if (type === "services")
        query = query
          .is("procedure_topic" as "slug", null)
          .is("transport_type" as "slug", null)
          .is("education_type" as "slug", null);
      if (type === "procedures") query = query.not("procedure_topic" as "slug", "is", null);
      if (type === "institutions") query = query.eq("place_type" as "slug", "institution");
      if (type === "businesses") query = query.eq("place_type" as "slug", "commerce");
      // Las campañas y los establecimientos se llevan en Salud.
      if (type === "facilities") query = query.eq("place_type" as "slug", "health");
      if (type === "campaigns") query = query.eq("event_type" as "slug", "salud");
      if (filters.categoria) query = query.eq("category.slug" as "slug", filters.categoria);
      if (type === "groups" && filters.ruta) query = query.eq("is_negritos" as "slug", "true");
      if (filters.estado === "por_confirmar") {
        // La confirmación es aparte del circuito editorial; lo archivado ya no espera respuesta.
        if (type === "groups" || type === "events")
          query = query
            .eq("confirmation" as "slug", "pending_confirmation")
            .neq("status", "archived");
      } else if (filters.estado !== "todos") query = query.eq("status", filters.estado);
      const text = cleanSearch(filters.q ?? "");
      if (text) query = query.ilike(titleColumn, `%${text}%`);
      const first = (filters.pagina - 1) * PAGE_SIZE;
      const { data, error, count, status } = await query
        .order("updated_at", { ascending: false })
        .range(first, first + PAGE_SIZE - 1);
      if (error?.code === "PGRST103") return { rows: [], total: count ?? 0 };
      if (error) throw toPanelError({ ...error, status });
      return { rows: z.array(listRow).parse(data), total: count ?? 0 };
    },
  });

const detailRow = z
  .object({
    id: z.string(),
    slug: z.string(),
    status: z.enum(contentStatuses),
    verification: z.enum(["unverified", "verified", "official"]),
    is_demo: z.boolean(),
    created_by: z.string().nullable(),
    approved_by: z.string().nullable(),
    updated_at: z.string(),
    published_at: z.string().nullable(),
  })
  .passthrough();
export type ContentDetail = z.output<typeof detailRow>;

export const contentDetailQuery = (type: ContentType, id: string) =>
  queryOptions({
    queryKey: ["panel", "content", type, "detail", id],
    queryFn: async () =>
      detailRow.parse(await unwrap(table(type).select("*").eq("id", id).single())),
    // Una recarga en segundo plano no debe competir con lo que se está escribiendo.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

export const revisionsQuery = (id: string) =>
  queryOptions({
    queryKey: ["panel", "content", "publications", "revisions", id],
    queryFn: () =>
      unwrap(
        getSupabase()
          .from("publication_revisions")
          .select("id,revision_number,status,title,edited_by,created_at")
          .eq("publication_id", id)
          .order("revision_number", { ascending: false }),
      ),
  });

export const sourceOptionsQuery = queryOptions({
  queryKey: ["panel", "sources", "options"],
  queryFn: () => unwrap(getSupabase().from("sources").select("id,name,status").order("name")),
});

export const groupOptionsQuery = queryOptions({
  queryKey: ["panel", "content", "groups", "options"],
  queryFn: () =>
    unwrap(
      getSupabase()
        .from("cultural_groups")
        .select("id,name,status")
        .neq("status", "archived")
        .order("name"),
    ),
});

export const placeOptionsQuery = queryOptions({
  queryKey: ["panel", "content", "places", "options"],
  queryFn: () =>
    unwrap(
      getSupabase()
        .from("places")
        .select("id,name,status,place_type")
        .neq("status", "archived")
        .order("name")
        // Los centros de salud suman cientos: el tope es el de la base.
        .limit(1000),
    ),
});

export const eventOptionsQuery = queryOptions({
  queryKey: ["panel", "content", "events", "options"],
  queryFn: () =>
    unwrap(
      getSupabase()
        .from("events")
        .select("id,title,status,starts_at")
        .in("status", ["draft", "in_review", "approved", "published"])
        .order("starts_at", { ascending: false })
        .limit(300),
    ),
});

/** Fechas de la Agenda enlazadas a una ficha cultural, en cualquier estado. */
export const groupDatesQuery = (groupId: string) =>
  queryOptions({
    queryKey: ["panel", "content", "events", "group", groupId],
    queryFn: () =>
      unwrap(
        getSupabase()
          .from("events")
          .select("id,title,status,starts_at,confirmation")
          .eq("group_id", groupId)
          .order("starts_at", { ascending: false })
          .limit(50),
      ),
  });

type RecordEntity =
  "publications" | "cultural_groups" | "places" | "services" | "business_promotions";

/** Quién cambió qué. La base registra los campos, no sus valores. */
export const recordHistoryQuery = (entity: RecordEntity, id: string) =>
  queryOptions({
    queryKey: ["panel", "content", entity, "history", id],
    queryFn: () =>
      unwrap(
        getSupabase()
          .from("audit_logs")
          .select("id,action,actor_id,changes,created_at")
          .eq("entity", entity)
          .eq("entity_id", id)
          .order("id", { ascending: false })
          .limit(50),
      ),
  });
