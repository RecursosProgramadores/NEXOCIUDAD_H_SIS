// NC-CLIMA-001. Las respuestas de Open-Meteo de esta prueba son ficticias.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CityProvider } from "@/components/nexociudad/shared";
import { HomeWeather, WeatherPage } from "@/components/nexociudad/weather";
import {
  conditionFor,
  conditionLabels,
  fetchWeather,
  formatWeatherDay,
  REFRESH_MS,
  SENAMHI_ALERTS_URL,
  weatherQuery,
  weatherUrl,
  WEATHER_DISTRICTS,
} from "@/lib/weather";

/** Tres distritos con datos distintos para reconocer cuál se muestra. */
function location(temperature: number, code: number) {
  const hours = Array.from({ length: 24 }, (_, i) => `2026-12-21T${String(i).padStart(2, "0")}:00`);
  const days = Array.from({ length: 7 }, (_, i) => `2026-12-${21 + i}`);
  return {
    timezone: "America/Lima",
    current: {
      time: "2026-12-21T18:45",
      temperature_2m: temperature,
      apparent_temperature: temperature + 1,
      relative_humidity_2m: 70,
      precipitation: 0.2,
      weather_code: code,
      wind_speed_10m: 6,
      surface_pressure: 818,
      is_day: 1,
    },
    hourly: {
      time: hours,
      temperature_2m: hours.map(() => temperature),
      weather_code: hours.map(() => code),
      precipitation_probability: hours.map(() => 40),
      wind_speed_10m: hours.map(() => 5),
      is_day: hours.map(() => 1),
    },
    daily: {
      time: days,
      weather_code: days.map(() => code),
      temperature_2m_max: days.map(() => temperature + 5),
      temperature_2m_min: days.map(() => temperature - 5),
      precipitation_probability_max: days.map(() => 60),
      precipitation_sum: days.map(() => 2.5),
      sunrise: days.map((d) => `${d}T05:42`),
      sunset: days.map((d) => `${d}T18:24`),
    },
  };
}
const payload = [location(21, 2), location(23, 61), location(25, 95)];

let fail = false;
let calls: string[] = [];

beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://ejemplo.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
  window.localStorage.clear();
  fail = false;
  calls = [];
  vi.stubGlobal("fetch", async (input: string) => {
    calls.push(String(input));
    if (String(input).startsWith("https://api.open-meteo.com")) {
      if (fail) return new Response("error", { status: 503 });
      return Response.json(payload);
    }
    const name = new URL(input).pathname.split("/").at(-1);
    if (name === "districts")
      return Response.json(WEATHER_DISTRICTS.map((n, i) => ({ slug: `d${i}`, name: n })));
    return Response.json([]);
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const meteoCalls = () => calls.filter((url) => url.startsWith("https://api.open-meteo.com"));

function renderPage(page: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <CityProvider>{page}</CityProvider> }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
  return client;
}

describe("Servicio de clima", () => {
  it("pide solo lo necesario, para los tres distritos y sin clave", () => {
    const url = new URL(weatherUrl());
    expect(url.origin + url.pathname).toBe("https://api.open-meteo.com/v1/forecast");
    expect(url.searchParams.get("latitude")!.split(",")).toHaveLength(3);
    expect(url.searchParams.get("timezone")).toBe("auto");
    expect(url.searchParams.get("forecast_days")).toBe("7");
    expect(url.searchParams.get("forecast_hours")).toBe("24");
    for (const key of ["current", "hourly", "daily"])
      expect(url.searchParams.get(key)).toBeTruthy();
    expect(url.search).not.toMatch(/key|apikey|token/i);
    // Centros públicos de OpenStreetMap, redondeados: nunca la ubicación de la persona.
    expect(url.searchParams.get("latitude")).toBe("-9.9293,-9.9449,-9.961");
  });

  it("traduce los códigos WMO sin mostrar números", () => {
    expect(conditionLabels[conditionFor(0)]).toBe("Despejado");
    expect(conditionLabels[conditionFor(2)]).toBe("Parcialmente nublado");
    expect(conditionLabels[conditionFor(3)]).toBe("Nublado");
    expect(conditionLabels[conditionFor(45)]).toBe("Niebla");
    expect(conditionLabels[conditionFor(51)]).toBe("Lluvia ligera");
    expect(conditionLabels[conditionFor(63)]).toBe("Lluvia moderada");
    expect(conditionLabels[conditionFor(65)]).toBe("Lluvia fuerte");
    expect(conditionLabels[conditionFor(95)]).toBe("Tormenta");
    expect(conditionLabels[conditionFor(7)]).toBe("Condición no disponible");
    expect(conditionLabels[conditionFor(null)]).toBe("Condición no disponible");
  });

  it("usa la copia de menos de 15 minutos sin salir a la red", async () => {
    const now = Date.now();
    const first = await fetchWeather(fetch, now);
    expect(first.fromCache).toBe(false);
    const again = await fetchWeather(fetch, now + REFRESH_MS - 1000);
    expect(meteoCalls()).toHaveLength(1);
    expect(again.districts.Amarilis.temperature).toBe(23);
    await fetchWeather(fetch, now + REFRESH_MS + 1000);
    expect(meteoCalls()).toHaveLength(2);
  });

  it("si la API falla conserva la última respuesta válida", async () => {
    const now = Date.now();
    await fetchWeather(fetch, now);
    fail = true;
    const kept = await fetchWeather(fetch, now + REFRESH_MS + 1000);
    expect(kept.fromCache).toBe(true);
    expect(kept.districts.Huánuco.temperature).toBe(21);
  });

  it("sin copia y sin respuesta avisa que no hay datos", async () => {
    fail = true;
    await expect(fetchWeather(fetch)).rejects.toThrow("Datos temporalmente no disponibles");
  });

  it("se actualiza sola cada 15 minutos y no en segundo plano", () => {
    expect(weatherQuery.refetchInterval).toBe(15 * 60_000);
    expect(weatherQuery.staleTime).toBe(15 * 60_000);
    expect(weatherQuery.refetchIntervalInBackground).toBe(false);
  });

  it("nombra los días en español", () => {
    expect(formatWeatherDay("2026-12-21", "2026-12-21")).toBe("Hoy");
    expect(formatWeatherDay("2026-12-22", "2026-12-21")).toBe("Mañana");
    expect(formatWeatherDay("2026-12-23", "2026-12-21")).toBe("miércoles 23 dic.");
  });
});

describe("Clima de hoy en la portada", () => {
  it("muestra Huánuco por defecto, con atribución y enlace", async () => {
    renderPage(<HomeWeather />);
    const region = await screen.findByRole("region", { name: /Clima de hoy/ });
    expect(await within(region).findByText("21 °C")).toBeInTheDocument();
    expect(within(region).getByText("Parcialmente nublado")).toBeInTheDocument();
    expect(within(region).getByText("Sensación térmica 22 °C")).toBeInTheDocument();
    expect(within(region).getByText("26 °C / 16 °C")).toBeInTheDocument();
    expect(within(region).getByText("60 %")).toBeInTheDocument();
    expect(within(region).getByText("6 km/h")).toBeInTheDocument();
    expect(within(region).getByText("70 %")).toBeInTheDocument();
    expect(within(region).getByText(/Actualizado a las/)).toBeInTheDocument();
    expect(within(region).getByText(/Datos meteorológicos:/)).toHaveTextContent("Open-Meteo");
    expect(within(region).getByRole("link", { name: /Ver clima completo/ })).toBeInTheDocument();
  });

  it("dos bloques comparten una sola consulta", async () => {
    renderPage(
      <>
        <HomeWeather />
        <HomeWeather />
      </>,
    );
    await waitFor(() => expect(screen.getAllByText("21 °C")).toHaveLength(2));
    expect(meteoCalls()).toHaveLength(1);
  });

  it("sin datos lo dice claramente", async () => {
    fail = true;
    renderPage(<HomeWeather />);
    expect(await screen.findByText("Datos temporalmente no disponibles")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
  });
});

describe("Página de clima", () => {
  it("cambia entre Huánuco, Amarilis y Pillco Marca y lo recuerda", async () => {
    renderPage(<WeatherPage />);
    expect(await screen.findByRole("heading", { name: "Ahora en Huánuco" })).toBeInTheDocument();
    const picker = screen.getByRole("group", { name: "Distrito del clima" });
    const amarilis = within(picker).getByRole("button", { name: "Amarilis" });
    await waitFor(() => expect(amarilis).toBeEnabled());
    fireEvent.click(amarilis);
    expect(await screen.findByRole("heading", { name: "Ahora en Amarilis" })).toBeInTheDocument();
    expect(amarilis).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByText("Lluvia ligera").length).toBeGreaterThan(0);
    expect(window.localStorage.getItem("nexociudad:distrito")).toBe("Amarilis");
    fireEvent.click(within(picker).getByRole("button", { name: "Pillco Marca" }));
    expect(
      await screen.findByRole("heading", { name: "Ahora en Pillco Marca" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Tormenta").length).toBeGreaterThan(0);
    expect(meteoCalls()).toHaveLength(1);
  });

  it("muestra 24 horas y 7 días con nombres accesibles", async () => {
    renderPage(<WeatherPage />);
    const hours = await screen.findByRole("list", { name: /Pronóstico por horas/ });
    expect(within(hours).getAllByRole("listitem")).toHaveLength(24);
    expect(within(hours).getAllByRole("img", { name: "Parcialmente nublado" })).toHaveLength(24);
    expect(hours).toHaveAttribute("tabindex", "0");
    const days = screen.getByRole("heading", { name: "Próximos 7 días" }).parentElement!;
    const rows = within(days).getAllByRole("listitem");
    expect(rows).toHaveLength(7);
    expect(rows[0]).toHaveTextContent("Hoy");
    expect(rows[0]).toHaveTextContent("Mínima 16 °C");
    expect(rows[0]).toHaveTextContent("Máxima 26 °C");
    expect(rows[0]).toHaveTextContent("Probabilidad de lluvia 60 %");
    expect(rows[0]).toHaveTextContent("2.5 mm");
    expect(rows[0]).toHaveTextContent("Salida del sol 5:42 a. m.");
    expect(rows[0]).toHaveTextContent("Puesta del sol 6:24 p. m.");
    expect(screen.getByText("Presión en superficie")).toBeInTheDocument();
  });

  it("separa el pronóstico de las alertas oficiales", async () => {
    renderPage(<WeatherPage />);
    const link = await screen.findByRole("link", {
      name: /Consultar alertas oficiales de SENAMHI/,
    });
    expect(link).toHaveAttribute("href", SENAMHI_ALERTS_URL);
    expect(screen.getByText(/pronóstico automático, no una alerta/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
