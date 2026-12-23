// Captura manual y revisión de fuentes. El original no se toca: solo se edita la propuesta.
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { getSupabase } from "@/lib/supabase";

import type { Database, Json } from "./database.types";
import { toPanelError, unwrap } from "./errors";
import { fromLimaInput } from "./format";
import { PAGE_SIZE } from "./reports";

export type ProposalStatus = Database["public"]["Enums"]["proposal_status"];
export type ProposalDecision = "accepted" | "needs_changes" | "rejected" | "archived";

const text = z.string().nullish().default(null);
const number = z.number().nullish().default(null);
/** Lo que se publicaría. Se valida al leer porque la base lo guarda como JSON. */
export const proposalContent = z.object({
  title: z.string().default(""),
  summary: z.string().default(""),
  body: z.string().nullish().default(""),
  category: text,
  district: text,
  occurred_at: text,
  expires_at: text,
  latitude: number,
  longitude: number,
  location_source: text,
  location_verified_on: text,
});
export type ProposalContent = z.output<typeof proposalContent>;

const evidenceSchema = z
  .object({ notes: z.string().default(""), links: z.array(z.string()).default([]) })
  .catch({ notes: "", links: [] });

const isWebUrl = (value: string) => {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

/** Quita el ancla y los parámetros de seguimiento: la misma publicación tiene así una sola dirección. */
export function cleanSourceUrl(value: string): string {
  if (!isWebUrl(value.trim())) return value.trim();
  const url = new URL(value.trim());
  url.hash = "";
  const tracking = [...url.searchParams.keys()].filter((key) =>
    /^(utm_.+|fbclid|gclid|mibextid|igsh|__cft__.*|__tn__)$/i.test(key),
  );
  for (const key of tracking) url.searchParams.delete(key);
  return url.toString();
}

/** Un enlace por línea. Devuelve también las líneas que no son un enlace web. */
export function parseLinks(value: string) {
  const lines = value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  return {
    links: lines.filter((line) => isWebUrl(line) && !/\s/.test(line)),
    invalid: lines.filter((line) => !isWebUrl(line) || /\s/.test(line)),
  };
}

/** Líneas que se quitaron y se añadieron entre dos versiones del texto original. */
export function diffLines(before: string, after: string) {
  const split = (value: string) =>
    value
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  const [old, current] = [split(before), split(after)];
  return {
    removed: old.filter((line) => !current.includes(line)),
    added: current.filter((line) => !old.includes(line)),
  };
}

const words = (value: string) =>
  new Set(
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 2),
  );

/** Parecido entre dos títulos, de 0 a 1, por las palabras que comparten. */
export function titleSimilarity(a: string, b: string): number {
  const [first, second] = [words(a), words(b)];
  const shared = [...first].filter((word) => second.has(word)).length;
  return shared === 0 ? 0 : shared / (first.size + second.size - shared);
}
export const SIMILAR = 0.6;

export type CaptureResult = {
  capture_id: string;
  proposal_id: string | null;
  duplicate: boolean;
};
const captureResult = z.object({
  capture_id: z.string(),
  proposal_id: z.string().nullable(),
  duplicate: z.boolean(),
});

const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

/** `token` identifica el envío: repetirlo no crea otra captura. */
export async function registerCapture(form: FormData, token: string): Promise<CaptureResult> {
  const occurred = field(form, "occurred_at");
  const args = {
    p_token: token,
    p_source_id: field(form, "source_id"),
    p_url: cleanSourceUrl(field(form, "url")),
    p_title: field(form, "title"),
    p_summary: field(form, "summary"),
    p_original_text: field(form, "original_text"),
    p_category_slug: field(form, "category"),
    p_district_slug: field(form, "district") || null,
    p_occurred_at: occurred ? fromLimaInput(occurred) : null,
    p_evidence: {
      notes: field(form, "notes"),
      links: parseLinks(field(form, "links")).links,
    },
  };
  // Los tipos generados no marcan como opcionales los parámetros que admiten null.
  type Args = Database["public"]["Functions"]["register_manual_capture"]["Args"];
  return captureResult.parse(
    await unwrap(getSupabase().rpc("register_manual_capture", args as unknown as Args)),
  );
}

export const reviewFiltersSchema = z.object({
  estado: z
    .enum(["pending", "needs_changes", "accepted", "rejected", "archived", "todos"])
    .catch("pending")
    .default("pending"),
  fuente: z.string().uuid().optional().catch(undefined),
  pagina: z.number().int().min(1).max(5000).catch(1).default(1),
});
export type ReviewFilters = z.output<typeof reviewFiltersSchema>;

export const proposalListQuery = (filters: ReviewFilters) =>
  queryOptions({
    queryKey: ["panel", "source-review", "list", filters],
    queryFn: async () => {
      let query = getSupabase()
        .from("ai_proposals")
        .select(
          "id,status,content,created_at,created_by,source:sources(name),capture:source_captures(revision)",
          { count: "exact" },
        );
      if (filters.estado !== "todos") query = query.eq("status", filters.estado);
      if (filters.fuente) query = query.eq("source_id", filters.fuente);
      const first = (filters.pagina - 1) * PAGE_SIZE;
      const { data, error, count, status } = await query
        .order("created_at", { ascending: false })
        .range(first, first + PAGE_SIZE - 1);
      if (error?.code === "PGRST103") return { rows: [], total: count ?? 0 };
      if (error) throw toPanelError({ ...error, status });
      return {
        rows: data.map((row) => ({ ...row, content: proposalContent.parse(row.content) })),
        total: count ?? 0,
      };
    },
  });

export const openProposalsQuery = queryOptions({
  queryKey: ["panel", "source-review", "open-count"],
  queryFn: async () => {
    const { count, error, status } = await getSupabase()
      .from("ai_proposals")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending");
    if (error) throw toPanelError({ ...error, status });
    return count ?? 0;
  },
  refetchInterval: 60_000,
});

const captureFields =
  "id,status,requested_url,extracted_title,extracted_excerpt,original_text,occurred_at,evidence,content_hash,revision,previous_capture_id,created_at,created_by";

export const proposalQuery = (id: string) =>
  queryOptions({
    queryKey: ["panel", "source-review", "detail", id],
    queryFn: async () => {
      const supabase = getSupabase();
      const row = await unwrap(
        supabase
          .from("ai_proposals")
          .select(
            `id,status,content,confidence,verified_on,review_note,reviewed_by,reviewed_at,created_by,created_at,updated_at,publication_id,source_id,source:sources(name,url,status,channel),capture:source_captures(${captureFields})`,
          )
          .eq("id", id)
          .single(),
      );
      const previousId = row.capture?.previous_capture_id;
      const previous = previousId
        ? await unwrap(
            supabase.from("source_captures").select(captureFields).eq("id", previousId).single(),
          )
        : null;
      return {
        ...row,
        content: proposalContent.parse(row.content),
        evidence: evidenceSchema.parse(row.capture?.evidence ?? {}),
        previous,
      };
    },
    // Una recarga en segundo plano no debe competir con lo que se está escribiendo.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
export type ProposalDetail = Awaited<
  ReturnType<NonNullable<ReturnType<typeof proposalQuery>["queryFn"]>>
>;

/** Publicaciones y propuestas abiertas con un título parecido, para no publicar lo mismo dos veces. */
export const similarQuery = (id: string, title: string, publicationId: string | null) =>
  queryOptions({
    queryKey: ["panel", "source-review", "similar", id, title],
    queryFn: async () => {
      const supabase = getSupabase();
      const [publications, proposals] = await Promise.all([
        unwrap(
          supabase
            .from("publications")
            .select("id,title,status")
            .neq("status", "archived")
            .order("created_at", { ascending: false })
            .limit(200),
        ),
        unwrap(
          supabase
            .from("ai_proposals")
            .select("id,content")
            .in("status", ["pending", "needs_changes"])
            .neq("id", id)
            .order("created_at", { ascending: false })
            .limit(200),
        ),
      ]);
      return [
        ...publications
          .filter((row) => row.id !== publicationId)
          .map((row) => ({ type: "publication" as const, id: row.id, title: row.title })),
        ...proposals.map((row) => ({
          type: "proposal" as const,
          id: row.id,
          title: proposalContent.parse(row.content).title,
        })),
      ].filter((row) => titleSimilarity(row.title, title) >= SIMILAR);
    },
  });

/** Convierte el formulario en la propuesta. Lo vacío pasa a null y la hora de Perú, a UTC. */
export function readProposalForm(form: FormData): ProposalContent {
  const moment = (name: string) => (field(form, name) ? fromLimaInput(field(form, name)) : null);
  const decimal = (name: string) => (field(form, name) ? Number(field(form, name)) : null);
  return {
    title: field(form, "title"),
    summary: field(form, "summary"),
    body: field(form, "body"),
    category: field(form, "category") || null,
    district: field(form, "district") || null,
    occurred_at: moment("occurred_at"),
    expires_at: moment("expires_at"),
    latitude: decimal("latitude"),
    longitude: decimal("longitude"),
    location_source: field(form, "location_source") || null,
    location_verified_on: field(form, "location_verified_on") || null,
  };
}

/** Motivo por el que la ubicación no se puede guardar, o `null` si está bien. */
export function locationProblem(content: ProposalContent): string | null {
  if ((content.latitude === null) !== (content.longitude === null)) {
    return "Escribe la latitud y la longitud, o deja las dos vacías.";
  }
  if (content.location_verified_on && (content.latitude === null || !content.location_source)) {
    return "Para dar por comprobada la ubicación hacen falta las coordenadas y su fuente.";
  }
  return null;
}

type Version = { id: string; updated_at: string };

export async function saveProposal(
  current: Version,
  content: ProposalContent,
  verifiedOn: string | null,
  resubmit: boolean,
): Promise<void> {
  type Args = Database["public"]["Functions"]["save_source_proposal"]["Args"];
  const args = {
    p_id: current.id,
    p_updated_at: current.updated_at,
    p_content: content as Json,
    p_verified_on: verifiedOn,
    p_resubmit: resubmit,
  };
  await unwrap(getSupabase().rpc("save_source_proposal", args as unknown as Args));
}

/** Devuelve la publicación creada, ya aprobada pero sin publicar. Solo al aprobar. */
export async function decideProposal(
  current: Version,
  decision: ProposalDecision,
  note: string,
): Promise<string | null> {
  return (await unwrap(
    getSupabase().rpc("review_source_proposal", {
      p_id: current.id,
      p_updated_at: current.updated_at,
      p_decision: decision,
      p_note: note.trim(),
    }),
  )) as string | null;
}
