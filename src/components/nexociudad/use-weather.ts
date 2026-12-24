import { useQuery } from "@tanstack/react-query";

import { weatherDistrict, weatherQuery } from "@/lib/weather";
import { useCityDistrict } from "./shared";

/** El clima de los tres distritos (una sola consulta compartida) y el distrito elegido. */
export function useWeather() {
  const { district, setDistrict } = useCityDistrict();
  const query = useQuery(weatherQuery);
  const chosen = weatherDistrict(district);
  return { query, chosen, setDistrict, data: query.data?.districts[chosen] };
}
