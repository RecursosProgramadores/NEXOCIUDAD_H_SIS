import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { getSupabase } from "@/lib/supabase";

import { toPanelError, unwrap } from "./errors";
import type { Tone } from "./format";
import { PAGE_SIZE } from "./reports";

export const messageStatus = {
  new: { label: "Nuevo", plural: "Nuevos", tone: "waiting" },
  answered: { label: "Atendido", plural: "Atendidos", tone: "good" },
  archived: { label: "Archivado", plural: "Archivados", tone: "off" },
} as const satisfies Record<string, { label: string; plural: string; tone: Tone }>;
export type MessageStatus = keyof typeof messageStatus;
export const messageStatuses = Object.keys(messageStatus) as [MessageStatus, ...MessageStatus[]];

export const messageFiltersSchema = z.object({
  estado: z.enum(messageStatuses).catch("new").default("new"),
  pagina: z.number().int().min(1).max(5000).catch(1).default(1),
});
export type MessageFilters = z.output<typeof messageFiltersSchema>;

/** Los nuevos, del más antiguo al más reciente: así nadie queda esperando al final. */
export const messagesQuery = ({ estado, pagina }: MessageFilters) =>
  queryOptions({
    queryKey: ["panel", "messages", "list", estado, pagina],
    queryFn: async () => {
      const first = (pagina - 1) * PAGE_SIZE;
      const { data, error, count, status } = await getSupabase()
        .from("contact_messages")
        .select("id,name,email,topic,message,status,created_at,updated_at", { count: "exact" })
        .eq("status", estado)
        .order("created_at", { ascending: estado === "new" })
        .order("id")
        .range(first, first + PAGE_SIZE - 1);
      if (error?.code === "PGRST103") return { rows: [], total: count ?? 0 };
      if (error) throw toPanelError({ ...error, status });
      return { rows: data ?? [], total: count ?? 0 };
    },
    refetchInterval: 60_000,
  });

export const openMessagesQuery = queryOptions({
  queryKey: ["panel", "messages", "open-count"],
  queryFn: async () => {
    const { count, error, status } = await getSupabase()
      .from("contact_messages")
      .select("id", { count: "exact", head: true })
      .eq("status", "new");
    if (error) throw toPanelError({ ...error, status });
    return count ?? 0;
  },
  refetchInterval: 60_000,
});

/** Solo cambia si sigue en el estado que se veía: otra persona pudo atenderlo antes. */
export async function setMessageStatus(id: string, from: MessageStatus, to: MessageStatus) {
  await unwrap(
    getSupabase()
      .from("contact_messages")
      .update({ status: to })
      .eq("id", id)
      .eq("status", from)
      .select("id")
      .single(),
  );
}
