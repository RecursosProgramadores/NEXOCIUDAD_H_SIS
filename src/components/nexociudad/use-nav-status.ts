import { useQuery } from "@tanstack/react-query";
import { useHydrated } from "@tanstack/react-router";

import { useNow } from "@/hooks/use-now";
import { cityContentQuery, filterByDistrict } from "@/lib/city-content";
import { jobsQuery } from "@/lib/jobs";
import { navStatuses } from "@/lib/navigation";
import { useSeen } from "@/lib/preferences";
import { weatherQuery } from "@/lib/weather";
import { useCityDistrict } from "./shared";

/**
 * Novedades del menú, con las mismas consultas que usan las páginas. Se piden después de mostrar
 * la página para no retrasarla. El clima no se pide aquí: solo se mira si alguna página lo trajo.
 */
export function useNavStatus() {
  const hydrated = useHydrated();
  const { district } = useCityDistrict();
  const content = useQuery({ ...cityContentQuery, enabled: hydrated });
  const jobs = useQuery({ ...jobsQuery, enabled: hydrated });
  const weather = useQuery({ ...weatherQuery, enabled: false });
  const seen = useSeen();
  const now = useNow();
  return {
    statuses: hydrated
      ? navStatuses({
          items: content.data && filterByDistrict(content.data, district),
          jobs: jobs.data,
          weather: weather.data,
          seen,
          now,
        })
      : {},
    pending: hydrated && content.isPending,
    failed: hydrated && content.isError,
    retry: () => void content.refetch(),
  };
}
export type NavState = ReturnType<typeof useNavStatus>;
