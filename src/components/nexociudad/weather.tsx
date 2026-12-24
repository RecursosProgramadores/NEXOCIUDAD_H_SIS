import { useId } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CircleAlert,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudRainWind,
  CloudSun,
  Droplets,
  ExternalLink,
  Gauge,
  Moon,
  RefreshCw,
  Snowflake,
  Sun,
  Sunrise,
  Sunset,
  Thermometer,
  Umbrella,
  Wind,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { filterByCategory, filterByDistrict, type LoadedContent } from "@/lib/city-content";
import {
  conditionLabels,
  formatFetchedAt,
  formatHour,
  formatLocalTime,
  formatTemp,
  formatWeatherDay,
  OPEN_METEO_URL,
  SENAMHI_ALERTS_URL,
  WEATHER_DISTRICTS,
  type Condition,
  type DistrictWeather,
  type WeatherData,
} from "@/lib/weather";
import { EmptyState, PageTitle, PostCard, SectionHeading, useCityContent } from "./shared";
import { useWeather } from "./use-weather";

const icons: Record<Condition, LucideIcon> = {
  clear: Sun,
  partly: CloudSun,
  cloudy: Cloud,
  fog: CloudFog,
  "light-rain": CloudDrizzle,
  rain: CloudRain,
  "heavy-rain": CloudRainWind,
  storm: CloudLightning,
  snow: Snowflake,
  unknown: Cloud,
};

/** Icono con nombre accesible. `decorative` cuando el texto de la condición ya está al lado. */
export function WeatherIcon({
  condition,
  isDay = true,
  decorative = false,
  className,
}: {
  condition: Condition;
  isDay?: boolean;
  decorative?: boolean;
  className?: string;
}) {
  const Icon =
    !isDay && condition === "clear"
      ? Moon
      : !isDay && condition === "partly"
        ? CloudMoon
        : icons[condition];
  return decorative ? (
    <Icon className={className} aria-hidden="true" />
  ) : (
    <Icon className={className} role="img" aria-label={conditionLabels[condition]} />
  );
}

const units = (value: number | null, unit: string) =>
  value === null ? "—" : `${Math.round(value)} ${unit}`;

function Attribution() {
  return (
    <p className="nc-weather-credit">
      Datos meteorológicos:{" "}
      <a href={OPEN_METEO_URL} rel="noopener noreferrer">
        Open-Meteo
      </a>
    </p>
  );
}

function Updated({ data }: { data: WeatherData }) {
  return (
    <p className="nc-weather-updated">
      <RefreshCw aria-hidden="true" />
      Actualizado a las {formatFetchedAt(data.fetchedAt)}
      {data.fromCache && " · Sin conexión con el servicio: se muestra el último dato válido."}
    </p>
  );
}

function Unavailable({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="nc-weather-empty" role="status">
      <CircleAlert aria-hidden="true" />
      <p>
        <strong>Datos temporalmente no disponibles</strong>
        <span>No pudimos consultar el pronóstico. Vuelve a intentarlo en unos minutos.</span>
      </p>
      <Button type="button" variant="outline" onClick={onRetry}>
        Reintentar
      </Button>
    </div>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <div className="nc-weather-loading" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" />
      <div aria-hidden="true" />
    </div>
  );
}

/** Selector de los tres distritos: un grupo de botones que también se maneja con teclado. */
function DistrictPicker() {
  const { chosen, setDistrict } = useWeather();
  return (
    <div className="nc-weather-picker" role="group" aria-label="Distrito del clima">
      {WEATHER_DISTRICTS.map((name) => (
        <button
          key={name}
          type="button"
          aria-pressed={chosen === name}
          onClick={() => setDistrict(name)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

const today = (weather: DistrictWeather) => weather.days[0];

// ── Portada ─────────────────────────────────────────────────────────────────

export function HomeWeather() {
  const { query, chosen, data } = useWeather();
  const titleId = useId();
  const day = data && today(data);
  return (
    <section className="nc-weather-home" aria-labelledby={titleId}>
      <div className="nc-weather-home-head">
        <h2 id={titleId}>
          Clima de hoy <span>· {chosen}</span>
        </h2>
        <Link to="/categoria/$slug" params={{ slug: "clima" }} className="nc-weather-more">
          Ver clima completo
          <ArrowRight aria-hidden="true" />
        </Link>
      </div>
      {query.isPending ? (
        <Loading label="Cargando el clima…" />
      ) : !data || !query.data ? (
        <Unavailable onRetry={() => void query.refetch()} />
      ) : (
        <>
          <div className="nc-weather-home-body">
            <div className="nc-weather-now">
              <WeatherIcon
                condition={data.condition}
                isDay={data.isDay}
                decorative
                className="nc-weather-now-icon"
              />
              <p>
                <strong className="nc-weather-temp">{formatTemp(data.temperature)}</strong>
                <span>{conditionLabels[data.condition]}</span>
                <span>Sensación térmica {formatTemp(data.feelsLike)}</span>
              </p>
            </div>
            <dl className="nc-weather-facts">
              <Fact icon={Thermometer} label="Máx. / mín.">
                {formatTemp(day?.max ?? null)} / {formatTemp(day?.min ?? null)}
              </Fact>
              <Fact icon={Umbrella} label="Prob. de lluvia">
                {units(day?.rainChance ?? null, "%")}
              </Fact>
              <Fact icon={Wind} label="Viento">
                {units(data.wind, "km/h")}
              </Fact>
              <Fact icon={Droplets} label="Humedad">
                {units(data.humidity, "%")}
              </Fact>
            </dl>
          </div>
          <div className="nc-weather-foot">
            <Updated data={query.data} />
            <Attribution />
          </div>
        </>
      )}
    </section>
  );
}

function Fact({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt>
        <Icon aria-hidden="true" />
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

// ── Página completa ─────────────────────────────────────────────────────────

export function WeatherPage({ initial }: { initial?: LoadedContent }) {
  const { query, chosen, data } = useWeather();
  const content = useCityContent(initial);
  const posts = filterByDistrict(filterByCategory(content.data ?? [], "clima"), chosen);
  return (
    <div className="nc-page nc-content-page nc-weather-page">
      <PageTitle
        eyebrow="SERVICIOS · HUÁNUCO"
        title="Clima"
        description="Pronóstico automático para Huánuco, Amarilis y Pillco Marca."
      />
      <DistrictPicker />

      <aside className="nc-weather-official" aria-label="Alertas oficiales">
        <p>
          <strong>Esto es un pronóstico automático, no una alerta.</strong> Para lluvias intensas,
          crecidas, friaje u otros eventos extremos, sigue los avisos oficiales.
        </p>
        <a href={SENAMHI_ALERTS_URL} rel="noopener noreferrer" className="nc-weather-more">
          Consultar alertas oficiales de SENAMHI
          <ExternalLink aria-hidden="true" />
        </a>
      </aside>

      {query.isPending ? (
        <Loading label="Cargando el pronóstico…" />
      ) : !data || !query.data ? (
        <Unavailable onRetry={() => void query.refetch()} />
      ) : (
        <>
          <CurrentWeather data={data} />
          <div className="nc-weather-foot">
            <Updated data={query.data} />
            <Attribution />
          </div>
          <HourlyForecast data={data} />
          <DailyForecast data={data} />
        </>
      )}

      {posts.length > 0 && (
        <section className="nc-related-section">
          <SectionHeading title="Publicaciones sobre clima y medioambiente" />
          <div className="nc-post-list">
            {posts.map((item) => (
              <PostCard key={`${item.type}-${item.ref}`} item={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function CurrentWeather({ data }: { data: DistrictWeather }) {
  return (
    <section className="nc-weather-current" aria-labelledby="clima-actual">
      <div className="nc-weather-current-main">
        <h2 id="clima-actual">Ahora en {data.district}</h2>
        <div className="nc-weather-now">
          <WeatherIcon
            condition={data.condition}
            isDay={data.isDay}
            decorative
            className="nc-weather-now-icon"
          />
          <p>
            <strong className="nc-weather-temp is-big">{formatTemp(data.temperature)}</strong>
            <span>{conditionLabels[data.condition]}</span>
            <span>Dato de las {formatLocalTime(data.observedAt)}</span>
          </p>
        </div>
      </div>
      <dl className="nc-weather-facts is-grid">
        <Fact icon={Thermometer} label="Sensación térmica">
          {formatTemp(data.feelsLike)}
        </Fact>
        <Fact icon={Droplets} label="Humedad">
          {units(data.humidity, "%")}
        </Fact>
        <Fact icon={Wind} label="Viento">
          {units(data.wind, "km/h")}
        </Fact>
        <Fact icon={Umbrella} label="Lluvia reciente">
          {data.rainMm === null ? "—" : `${data.rainMm.toFixed(1)} mm`}
        </Fact>
        {data.pressure !== null && (
          <Fact icon={Gauge} label="Presión en superficie">
            {units(data.pressure, "hPa")}
          </Fact>
        )}
      </dl>
    </section>
  );
}

function HourlyForecast({ data }: { data: DistrictWeather }) {
  return (
    <section className="nc-weather-section" aria-labelledby="clima-horas">
      <h2 id="clima-horas">Próximas 24 horas</h2>
      <ol className="nc-weather-hours" tabIndex={0} aria-label="Pronóstico por horas, desplazable">
        {data.hours.map((hour) => (
          <li key={hour.time}>
            <time dateTime={hour.time}>{formatHour(hour.time)}</time>
            <WeatherIcon condition={hour.condition} isDay={hour.isDay} />
            <strong>{formatTemp(hour.temperature)}</strong>
            <span className="nc-weather-rain">
              <span className="sr-only">Probabilidad de lluvia </span>
              <Umbrella aria-hidden="true" />
              {units(hour.rainChance, "%")}
            </span>
            <span
              className="nc-weather-rain-bar"
              aria-hidden="true"
              style={{ ["--rain" as string]: `${hour.rainChance ?? 0}%` }}
            />
            <span className="nc-weather-wind">
              <span className="sr-only">Viento </span>
              <Wind aria-hidden="true" />
              {units(hour.wind, "km/h")}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function DailyForecast({ data }: { data: DistrictWeather }) {
  const first = data.days[0]?.date ?? "";
  const known = data.days
    .flatMap((day) => [day.min, day.max])
    .filter((v): v is number => v !== null);
  const low = Math.min(...known);
  const high = Math.max(...known);
  const span = Math.max(high - low, 1);
  return (
    <section className="nc-weather-section" aria-labelledby="clima-dias">
      <h2 id="clima-dias">Próximos 7 días</h2>
      <ol className="nc-weather-days">
        {data.days.map((day) => {
          const label = formatWeatherDay(day.date, first);
          return (
            <li key={day.date}>
              <time dateTime={day.date} className="nc-weather-day-name">
                {label}
              </time>
              <span className="nc-weather-day-sky">
                <WeatherIcon condition={day.condition} decorative />
                {conditionLabels[day.condition]}
              </span>
              <span className="nc-weather-day-range">
                <span className="nc-weather-min">
                  <span className="sr-only">Mínima </span>
                  {formatTemp(day.min)}
                </span>
                {day.min !== null && day.max !== null && (
                  <span className="nc-weather-range-track" aria-hidden="true">
                    <span
                      style={{
                        left: `${((day.min - low) / span) * 100}%`,
                        width: `${((day.max - day.min) / span) * 100}%`,
                      }}
                    />
                  </span>
                )}
                <span className="nc-weather-max">
                  <span className="sr-only">Máxima </span>
                  {formatTemp(day.max)}
                </span>
              </span>
              <span className="nc-weather-day-rain">
                <Umbrella aria-hidden="true" />
                <span className="sr-only">Probabilidad de lluvia </span>
                {units(day.rainChance, "%")}
                <span className="nc-weather-mm">
                  {day.rainMm === null ? "" : ` · ${day.rainMm.toFixed(1)} mm`}
                  {day.rainMm !== null && <span className="sr-only"> estimados</span>}
                </span>
              </span>
              <span className="nc-weather-day-sun">
                <span>
                  <Sunrise aria-hidden="true" />
                  <span className="sr-only">Salida del sol </span>
                  {day.sunrise ? formatLocalTime(day.sunrise) : "—"}
                </span>
                <span>
                  <Sunset aria-hidden="true" />
                  <span className="sr-only">Puesta del sol </span>
                  {day.sunset ? formatLocalTime(day.sunset) : "—"}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      {data.days.length === 0 && (
        <EmptyState title="Sin pronóstico diario" description="Vuelve a intentarlo más tarde." />
      )}
    </section>
  );
}
