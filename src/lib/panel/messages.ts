import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { getSupabase } from "@/lib/supabase";

import { toPanelError, unwrap } from "./errors";
import { messageFiltersSchema, messageStatuses, PAGE_SIZE, type MessageFilters } from "./filters";
import type { Tone } from "./format";

export type MessageStatus = (typeof messageStatuses)[number];
export const messageStatus = {
  new: { label: "Nuevo", plural: "Nuevos", tone: "waiting" },
  answered: { label: "Atendido", plural: "Atendidos", tone: "good" },
  archived: { label: "Archivado", plural: "Archivados", tone: "off" },
} as const satisfies Record<MessageStatus, { label: string; plural: string; tone: Tone }>;
export { messageFiltersSchema, messageStatuses, type MessageFilters };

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
