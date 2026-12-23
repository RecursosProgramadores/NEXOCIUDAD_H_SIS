import { queryOptions } from "@tanstack/react-query";

import { getSupabase } from "@/lib/supabase";

import { toPanelError } from "./errors";
import { PAGE_SIZE } from "./reports";

export const entityNames: Record<string, string> = {
  citizen_reports: "Reporte",
  citizen_report_contacts: "Contacto de reporte",
  citizen_report_images: "Foto de reporte",
  report_messages: "Mensaje de seguimiento",
  contact_messages: "Mensaje de contacto",
  road_closures: "Cierre",
  publications: "Publicación",
  events: "Evento",
  cultural_groups: "Ficha cultural",
  cultural_media: "Foto o video de ficha",
  services: "Servicio",
  places: "Lugar",
  place_media: "Foto o video de lugar",
  business_promotions: "Promoción de un negocio",
  business_contacts: "Contacto de un negocio",
  place_sources: "Fuente de lugar",
  provinces: "Provincia",
  job_opportunities: "Oportunidad de empleo",
  job_reports: "Aviso sobre una oportunidad",
  sources: "Fuente",
  source_internal: "Datos internos de fuente",
  source_captures: "Captura",
  ai_proposals: "Propuesta de fuente",
  source_categories: "Categoría de fuente",
  user_roles: "Rol",
  profiles: "Perfil",
  categories: "Categoría",
  districts: "Distrito",
};

export const auditActions: Record<string, string> = {
  insert: "Creó",
  update: "Cambió",
  delete: "Retiró",
  view: "Vio",
  download: "Descargó",
};

export const decisionsQuery = (page: number) =>
  queryOptions({
    queryKey: ["panel", "history", "all", page],
    queryFn: async () => {
      const first = (page - 1) * PAGE_SIZE;
      const { data, error, count, status } = await getSupabase()
        .from("report_reviews")
        .select(
          "id,action,reason,comment,evidence,details,reviewer_id,previous_status,new_status,previous_expires_at,new_expires_at,created_at,report_id,road_closure_id,report:citizen_reports(street_reference,is_test),closure:road_closures(street)",
          { count: "exact" },
        )
        .order("created_at", { ascending: false })
        .range(first, first + PAGE_SIZE - 1);
      if (error?.code === "PGRST103") return { rows: [], total: count ?? 0 };
      if (error) throw toPanelError({ ...error, status });
      return { rows: data ?? [], total: count ?? 0 };
    },
  });

export const auditQuery = (page: number) =>
  queryOptions({
    queryKey: ["panel", "audit", page],
    queryFn: async () => {
      const first = (page - 1) * PAGE_SIZE;
      const { data, error, count, status } = await getSupabase()
        .from("audit_logs")
        .select("id,action,entity,entity_id,actor_id,changes,created_at", { count: "exact" })
        .order("id", { ascending: false })
        .range(first, first + PAGE_SIZE - 1);
      if (error?.code === "PGRST103") return { rows: [], total: count ?? 0 };
      if (error) throw toPanelError({ ...error, status });
      return { rows: data ?? [], total: count ?? 0 };
    },
  });
