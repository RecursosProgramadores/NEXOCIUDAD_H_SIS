import { useQuery } from "@tanstack/react-query";

import { newsQuery, type LoadedNews } from "@/lib/news";

export function useNews(initial?: LoadedNews) {
  return useQuery({
    ...newsQuery,
    ...(initial ? { initialData: initial.items, initialDataUpdatedAt: initial.loadedAt } : {}),
  });
}
