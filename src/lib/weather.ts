// NC-CLIMA-001 · Pronóstico automático de Open-Meteo (sin clave ni costo).
//
// Una sola consulta trae los tres distritos, cada 15 minutos como máximo. Se usan solo los
// centros públicos de cada distrito: nunca la ubicación de la persona. La última respuesta
// válida se guarda en este navegador para mostrarse si la API falla.
//
// Esto es un pronóstico, no una alerta. Las alertas oficiales son de SENAMHI.
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { DAY, LIMA } from "@/lib/lima-time";
import { districtCenters, type Coordinates } from "@/lib/map-config";

export const WEATHER_DISTRICTS = ["Huánuco", "Amarilis", "Pillco Marca"] as const;
export type WeatherDistrict = (typeof WEATHER_DISTRICTS)[number];
export const DEFAULT_WEATHER_DISTRICT: WeatherDistrict = "Huánuco";

export const REFRESH_MS = 15 * 60_000;
/** Pasado este tiempo, una copia guardada ya no se muestra. */
const CACHE_MAX_MS = DAY;
const CACHE_KEY = "nexociudad:clima";

export const SENAMHI_ALERTS_URL = "https://www.senamhi.gob.pe/?p=aviso-meteorologico";
export const OPEN_METEO_URL = "https://open-meteo.com/";

const CURRENT = [
  "temperature_2m",
  "apparent_temperature",
  "relative_humidity_2m",
  "precipitation",
  "weather_code",
  "wind_speed_10m",
  "surface_pressure",
  "is_day",
];
const HOURLY = [
  "temperature_2m",
  "weather_code",
  "precipitation_probability",
  "wind_speed_10m",
  "is_day",
];
const DAILY = [
  "weather_code",
  "temperature_2m_max",
  "temperature_2m_min",
  "precipitation_probability_max",
  "precipitation_sum",
  "sunrise",
  "sunset",
];

export const weatherDistrict = (name: string): WeatherDistrict =>
  (WEATHER_DISTRICTS as readonly string[]).includes(name)
    ? (name as WeatherDistrict)
    : DEFAULT_WEATHER_DISTRICT;

/** Coordenadas públicas del centro de cada distrito, redondeadas a 4 decimales (~11 m). */
export const weatherPoints = (): Coordinates[] =>
  WEATHER_DISTRICTS.map((name) => {
    const [lat, lng] = districtCenters[name]!;
    return [Number(lat.toFixed(4)), Number(lng.toFixed(4))];
  });

export function weatherUrl(points = weatherPoints()) {
  const params = new URLSearchParams({
    latitude: points.map(([lat]) => lat).join(","),
    longitude: points.map(([, lng]) => lng).join(","),
    current: CURRENT.join(","),
    hourly: HOURLY.join(","),
    daily: DAILY.join(","),
    timezone: "auto",
    forecast_days: "7",
    forecast_hours: "24",
  });
  return `https://api.open-meteo.com/v1/forecast?${params}`;
}

// ── Códigos WMO → español ─────────────────────────────────────────────────────

export type Condition =
  | "clear"
  | "partly"
  | "cloudy"
  | "fog"
  | "light-rain"
  | "rain"
  | "heavy-rain"
  | "storm"
  | "snow"
  | "unknown";

export const conditionLabels: Record<Condition, string> = {
  clear: "Despejado",
  partly: "Parcialmente nublado",
  cloudy: "Nublado",
  fog: "Niebla",
  "light-rain": "Lluvia ligera",
  rain: "Lluvia moderada",
  "heavy-rain": "Lluvia fuerte",
  storm: "Tormenta",
  snow: "Nieve o granizo",
  unknown: "Condición no disponible",
};

/** Traduce un código WMO 4677 a una condición sencilla. Nunca se muestra el número. */
export function conditionFor(code: number | null | undefined): Condition {
  if (code === null || code === undefined) return "unknown";
  if (code === 0) return "clear";
  if (code === 1 || code === 2) return "partly";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if ([51, 53, 55, 56, 57, 61, 80].includes(code)) return "light-rain";
  if ([63, 81].includes(code)) return "rain";
  if ([65, 66, 67, 82].includes(code)) return "heavy-rain";
  if ([95, 96, 99].includes(code)) return "storm";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "snow";
  return "unknown";
}

// ── Respuesta ─────────────────────────────────────────────────────────────────

const num = z.number().nullable();
const location = z.object({
  timezone: z.string(),
  current: z.object({
    time: z.string(),
    temperature_2m: num,
    apparent_temperature: num,
    relative_humidity_2m: num,
    precipitation: num,
    weather_code: num,
    wind_speed_10m: num,
    surface_pressure: num.optional(),
    is_day: num,
  }),
  hourly: z.object({
    time: z.array(z.string()),
    temperature_2m: z.array(num),
    weather_code: z.array(num),
    precipitation_probability: z.array(num),
    wind_speed_10m: z.array(num),
    is_day: z.array(num),
  }),
  daily: z.object({
    time: z.array(z.string()),
    weather_code: z.array(num),
    temperature_2m_max: z.array(num),
    temperature_2m_min: z.array(num),
    precipitation_probability_max: z.array(num),
    precipitation_sum: z.array(num),
    sunrise: z.array(z.string()),
    sunset: z.array(z.string()),
  }),
});
const response = z.array(location).length(WEATHER_DISTRICTS.length);

export type WeatherHour = {
  time: string;
  temperature: number | null;
  condition: Condition;
  isDay: boolean;
  rainChance: number | null;
  wind: number | null;
};
export type WeatherDay = {
  date: string;
  max: number | null;
  min: number | null;
  condition: Condition;
  rainChance: number | null;
  rainMm: number | null;
  sunrise: string;
  sunset: string;
};
export type DistrictWeather = {
  district: WeatherDistrict;
  /** Hora local del dato, `YYYY-MM-DDTHH:mm`. */
  observedAt: string;
  temperature: number | null;
  feelsLike: number | null;
  humidity: number | null;
  rainMm: number | null;
  wind: number | null;
  pressure: number | null;
  condition: Condition;
  isDay: boolean;
  hours: WeatherHour[];
  days: WeatherDay[];
};
export type WeatherData = {
  districts: Record<WeatherDistrict, DistrictWeather>;
  /** Momento de la consulta (ms). */
  fetchedAt: number;
  /** La API falló y se muestra la última copia guardada. */
  fromCache: boolean;
};

export function parseWeather(json: unknown, fetchedAt: number): WeatherData {
  const parsed = response.parse(json);
  const entries = WEATHER_DISTRICTS.map((district, index): [WeatherDistrict, DistrictWeather] => {
    const { current, hourly, daily } = parsed[index]!;
    return [
      district,
      {
        district,
        observedAt: current.time,
        temperature: current.temperature_2m,
        feelsLike: current.apparent_temperature,
        humidity: current.relative_humidity_2m,
        rainMm: current.precipitation,
        wind: current.wind_speed_10m,
        pressure: current.surface_pressure ?? null,
        condition: conditionFor(current.weather_code),
        isDay: current.is_day !== 0,
        hours: hourly.time.map((time, i) => ({
          time,
          temperature: hourly.temperature_2m[i] ?? null,
          condition: conditionFor(hourly.weather_code[i]),
          isDay: hourly.is_day[i] !== 0,
          rainChance: hourly.precipitation_probability[i] ?? null,
          wind: hourly.wind_speed_10m[i] ?? null,
        })),
        days: daily.time.map((date, i) => ({
          date,
          max: daily.temperature_2m_max[i] ?? null,
          min: daily.temperature_2m_min[i] ?? null,
          condition: conditionFor(daily.weather_code[i]),
          rainChance: daily.precipitation_probability_max[i] ?? null,
          rainMm: daily.precipitation_sum[i] ?? null,
          sunrise: daily.sunrise[i] ?? "",
          sunset: daily.sunset[i] ?? "",
        })),
      },
    ];
  });
  return {
    districts: Object.fromEntries(entries) as Record<WeatherDistrict, DistrictWeather>,
    fetchedAt,
    fromCache: false,
  };
}

// ── Copia local (solo datos meteorológicos públicos) ─────────────────────────

type Saved = { at: number; json: unknown };

function readSaved(now: number): WeatherData | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Saved;
    if (typeof saved.at !== "number" || now - saved.at > CACHE_MAX_MS) return null;
    return parseWeather(saved.json, saved.at);
  } catch {
    return null;
  }
}

function writeSaved(saved: Saved) {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(saved));
  } catch {
    // Sin almacenamiento: vale la copia en memoria de React Query.
  }
}

export class WeatherUnavailable extends Error {
  constructor() {
    super("Datos temporalmente no disponibles");
  }
}

/**
 * La única consulta del clima. Si hay una copia de menos de 15 minutos no sale a la red;
 * si la API falla, devuelve la última copia válida marcada como tal.
 */
export async function fetchWeather(
  fetcher: typeof fetch = fetch,
  now = Date.now(),
): Promise<WeatherData> {
  const saved = typeof window === "undefined" ? null : readSaved(now);
  if (saved && now - saved.fetchedAt < REFRESH_MS) return saved;
  try {
    const result = await fetcher(weatherUrl(), { headers: { Accept: "application/json" } });
    if (!result.ok) throw new Error(`Open-Meteo ${result.status}`);
    const json: unknown = await result.json();
    const data = parseWeather(json, now);
    if (typeof window !== "undefined") writeSaved({ at: now, json });
    return data;
  } catch {
    if (saved) return { ...saved, fromCache: true };
    throw new WeatherUnavailable();
  }
}

export const weatherQuery = queryOptions({
  queryKey: ["weather", "open-meteo"],
  queryFn: () => fetchWeather(),
  staleTime: REFRESH_MS,
  gcTime: CACHE_MAX_MS,
  refetchInterval: REFRESH_MS,
  // Pestaña oculta: no consulta. Al volver, solo si ya pasaron 15 minutos.
  refetchIntervalInBackground: false,
  refetchOnWindowFocus: true,
  retry: 1,
});

// ── Formato ──────────────────────────────────────────────────────────────────

export const formatTemp = (value: number | null) =>
  value === null ? "—" : `${Math.round(value)} °C`;

/** «6:45 p. m.» desde una hora local `YYYY-MM-DDTHH:mm` (ya está en hora de Perú). */
export function formatLocalTime(value: string) {
  const [, time = ""] = value.split("T");
  const [h = 0, m = 0] = time.split(":").map(Number);
  const suffix = h < 12 ? "a. m." : "p. m.";
  const hour = h % 12 || 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatHour(value: string) {
  const [, time = ""] = value.split("T");
  const h = Number(time.slice(0, 2));
  return `${h % 12 || 12} ${h < 12 ? "a. m." : "p. m."}`;
}

const dayNames = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const monthNames = [
  "ene.",
  "feb.",
  "mar.",
  "abr.",
  "may.",
  "jun.",
  "jul.",
  "ago.",
  "sept.",
  "oct.",
  "nov.",
  "dic.",
];

/** «Hoy», «Mañana» o «martes 23 dic.», a partir de la fecha local del pronóstico. */
export function formatWeatherDay(date: string, today: string) {
  if (date === today) return "Hoy";
  const [y = 0, mo = 1, d = 1] = date.split("-").map(Number);
  const value = new Date(Date.UTC(y, mo - 1, d));
  const [ty = 0, tm = 1, td = 1] = today.split("-").map(Number);
  if (value.getTime() - Date.UTC(ty, tm - 1, td) === DAY) return "Mañana";
  return `${dayNames[value.getUTCDay()]} ${d} ${monthNames[mo - 1]}`;
}

/** Hora de la consulta en Perú, para «Actualizado a las…». */
export function formatFetchedAt(ms: number) {
  return new Intl.DateTimeFormat("es-PE", {
    timeZone: LIMA,
    hour: "numeric",
    minute: "2-digit",
  }).format(ms);
}
