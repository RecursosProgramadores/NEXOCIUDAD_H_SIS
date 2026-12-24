import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { agendaItems, isUpcoming } from "@/lib/agenda";
import type { LoadedContent } from "@/lib/city-content";
import { cultureQuery, type LoadedCulture } from "@/lib/culture";
import { useCityContent } from "./shared";

export function useCulture(initial?: LoadedCulture) {
  return useQuery({
    ...cultureQuery,
    ...(initial ? { initialData: initial.items, initialDataUpdatedAt: initial.loadedAt } : {}),
  });
}

/** Fechas próximas de la Agenda, para enlazar fichas y actividades. */
export function useAgendaActivities(initial?: LoadedContent) {
  const content = useCityContent(initial);
  const now = content.dataUpdatedAt || Date.now();
  const activities = useMemo(
    () => agendaItems(content.data ?? []).filter((item) => isUpcoming(item, now)),
    [content.data, now],
  );
  return { content, activities };
}
