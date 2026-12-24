import { queryOptions } from "@tanstack/react-query";

import { getSupabase } from "@/lib/supabase";

import type { Database } from "./database.types";
import { unwrap } from "./errors";

type SourceStatus = Database["public"]["Enums"]["source_status"];

export const sourceTypes: Record<string, string> = {
  institution: "Institución",
  media: "Medio de comunicación",
  community: "Comunidad",
  internal: "Interna",
};

/** Cómo se obtiene la información. Hoy todas se registran a mano; el resto son fases posteriores. */
export const sourceChannels: Record<string, string> = {
  manual: "Captura manual",
  facebook: "Página de Facebook",
  web: "Web oficial",
  rss: "Canal RSS",
};

export const connectionStatus: Record<string, string> = {
  manual: "Manual",
  not_configured: "Sin conectar",
  connected: "Conectada",
  error: "Con error",
  unauthorized: "Sin permiso",
};

export const sourcesQuery = queryOptions({
  queryKey: ["panel", "sources", "list"],
  queryFn: () =>
    unwrap(
      getSupabase()
        .from("sources")
        .select(
          "id,name,url,allowed_domain,source_type,status,updated_at,channel,institution,external_id,district_id,district:districts(slug,name),categories:source_categories(category:categories(id,slug,short_title))",
        )
        .order("name"),
    ),
});
export type SourceRow = Awaited<ReturnType<NonNullable<(typeof sourcesQuery)["queryFn"]>>>[number];

export type SourceInternal = {
  contact_name: string | null;
  contact_email: string | null;
  terms_notes: string | null;
  responsible_id: string | null;
  verified_on: string | null;
};

/** Seguimiento de todas las fuentes. Solo operador de fuentes y administrador. */
export const sourceTrackingQuery = queryOptions({
  queryKey: ["panel", "sources", "tracking"],
  queryFn: async () => {
    const rows = await unwrap(
      getSupabase()
        .from("source_internal")
        .select(
          "source_id,responsible_id,verified_on,last_captured_at,next_attempt_at,connection_status",
        ),
    );
    return new Map(rows.map((row) => [row.source_id, row]));
  },
});
export type SourceTracking = NonNullable<
  ReturnType<Awaited<ReturnType<NonNullable<(typeof sourceTrackingQuery)["queryFn"]>>>["get"]>
>;

/** Contacto y condiciones de uso. Solo operador de fuentes y administrador. */
export const sourceInternalQuery = (id: string) =>
  queryOptions({
    queryKey: ["panel", "sources", "internal", id],
    queryFn: (): Promise<SourceInternal | null> =>
      unwrap(
        getSupabase()
          .from("source_internal")
          .select("contact_name,contact_email,terms_notes,responsible_id,verified_on")
          .eq("source_id", id)
          .maybeSingle(),
      ),
  });

export const capturesQuery = queryOptions({
  queryKey: ["panel", "sources", "captures"],
  queryFn: () =>
    unwrap(
      getSupabase()
        .from("source_captures")
        .select(
          "id,status,requested_url,extracted_title,error_message,created_at,revision,source:sources!inner(name)",
        )
        .order("created_at", { ascending: false })
        .limit(50),
    ),
  refetchInterval: 60_000,
});

const optional = (form: FormData, name: string) => String(form.get(name) ?? "").trim() || null;

export async function saveSource(form: FormData, userId: string, id?: string): Promise<void> {
  const supabase = getSupabase();
  const values = {
    name: String(form.get("name")).trim(),
    source_type: String(form.get("source_type")),
    url: optional(form, "url"),
    allowed_domain: optional(form, "allowed_domain")?.toLowerCase() ?? null,
    channel: String(form.get("channel")),
    institution: optional(form, "institution"),
    external_id: optional(form, "external_id"),
    district_id: optional(form, "district_id"),
  };
  const saved = await unwrap(
    id
      ? supabase.from("sources").update(values).eq("id", id).select("id").single()
      : supabase
          .from("sources")
          .insert({ ...values, created_by: userId })
          .select("id")
          .single(),
  );
  const internal = {
    contact_name: optional(form, "contact_name"),
    contact_email: optional(form, "contact_email"),
    terms_notes: optional(form, "terms_notes"),
    responsible_id: optional(form, "responsible_id"),
    verified_on: optional(form, "verified_on"),
    // Ninguna fuente se conecta todavía. La fase que las conecte fijará este estado.
    connection_status: values.channel === "manual" ? "manual" : "not_configured",
  };
  await unwrap(
    supabase
      .from("source_internal")
      .upsert({ source_id: saved.id, ...internal })
      .select("source_id")
      .single(),
  );
  await saveSourceCategories(saved.id, form.getAll("categories").map(String));
}

async function saveSourceCategories(sourceId: string, chosen: string[]): Promise<void> {
  const supabase = getSupabase();
  const current = await unwrap(
    supabase.from("source_categories").select("category_id").eq("source_id", sourceId),
  );
  const existing = current.map((row) => row.category_id);
  const removed = existing.filter((id) => !chosen.includes(id));
  const added = chosen.filter((id) => !existing.includes(id));
  if (removed.length > 0) {
    await unwrap(
      supabase
        .from("source_categories")
        .delete()
        .eq("source_id", sourceId)
        .in("category_id", removed)
        .select("category_id"),
    );
  }
  if (added.length > 0) {
    await unwrap(
      supabase
        .from("source_categories")
        .insert(added.map((category_id) => ({ source_id: sourceId, category_id })))
        .select("category_id"),
    );
  }
}

export async function changeSourceStatus(id: string, status: SourceStatus): Promise<void> {
  await unwrap(getSupabase().from("sources").update({ status }).eq("id", id).select("id").single());
}

/** Pasos posibles desde cada estado. Solo los da un administrador. */
export const sourceSteps: Record<SourceStatus, { to: SourceStatus; label: string }[]> = {
  proposed: [
    { to: "enabled", label: "Habilitar" },
    { to: "retired", label: "Descartar" },
  ],
  enabled: [
    { to: "paused", label: "Pausar" },
    { to: "retired", label: "Retirar" },
  ],
  paused: [
    { to: "enabled", label: "Reanudar" },
    { to: "retired", label: "Retirar" },
  ],
  retired: [{ to: "proposed", label: "Volver a proponer" }],
};
