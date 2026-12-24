import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, Plus, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatMoment, formatShortMonth } from "@/lib/calendar";
import {
  filterByDistrict,
  steadyOrder,
  type CityItem,
  type LoadedContent,
} from "@/lib/city-content";
import { ALL_DISTRICTS } from "@/lib/district-choice";
import {
  CategoryIcon,
  ContentStatus,
  EmptyState,
  ItemLink,
  PostCard,
  SectionHeading,
  SectionLink,
  StatusTag,
  useCatalogs,
  useCityContent,
  useCityDistrict,
} from "./shared";
import { AlliesStrip } from "./commerce-page";
import { HomeHero } from "./home-hero";
import { TourismStrip } from "./tourism-page";
import { alertState, isAlert, isPowerIssue, isRoadIssue, levelRank } from "@/lib/alerts";
import { cityPulse, countOf, isCityAlert, pulseText, type PulseKey } from "@/lib/navigation";
import { conditionLabels, formatTemp } from "@/lib/weather";
import { useNow } from "@/hooks/use-now";
import { useWeather } from "./use-weather";
import { HomeWeather } from "./weather";

const isNotice = (item: CityItem, now: number) =>
  isRoadIssue(item) || isPowerIssue(item) || isCityAlert(item, now);
/** Las alertas oficiales van primero, de mayor a menor nivel; después, las que aún no empiezan. */
const weight = (item: CityItem, now: number) =>
  !isAlert(item) ? 0 : alertState(item, now) === "upcoming" ? 0.5 : levelRank(item.alert.level);

export function HomePage({ initial }: { initial?: LoadedContent }) {
  const { district } = useCityDistrict();
  const content = useCityContent(initial);
  const all = content.data ?? [];
  const items = filterByDistrict(all, district);
  const now = useNow();
  const notices = items
    .filter((item) => isNotice(item, now))
    .sort((a, b) => weight(b, now) - weight(a, now));
  const events = items.filter((item) => item.type === "event");
  // Solo caben tres: sin desempate, las obras con la misma fecha se turnaban al recargar.
  const recent = steadyOrder(
    items.filter(
      (item) => !["event", "place"].includes(item.type) && !isNotice(item, now) && !isAlert(item),
    ),
  ).slice(0, 3);
  const place = district === ALL_DISTRICTS ? "Huánuco" : district;

  return (
    <div className="nc-page nc-home-page">
      <HomeHero items={all} />

      <section className="nc-now" aria-labelledby="ahora">
        <div className="nc-now-heading">
          <h2 id="ahora">Ahora en {place}</h2>
          {content.data && (
            <p>
              <RefreshCw key={content.dataUpdatedAt} aria-hidden="true" />
              Consultado: {formatMoment(new Date(content.dataUpdatedAt).toISOString())}
            </p>
          )}
        </div>
        {content.isError && <ContentStatus content={content} />}
        <ul className="nc-line nc-line--now">
          <PulseStop name="transito" label="Tránsito" items={items} content={content} now={now} />
          <PulseStop
            name="electricidad"
            label="Electricidad"
            items={items}
            content={content}
            now={now}
          />
          <PulseStop name="alertas" label="Alertas" items={items} content={content} now={now} />
          <PulseStop name="agenda" label="Agenda" items={items} content={content} now={now} />
          <WeatherStop />
        </ul>
      </section>

      <div className="nc-home-content">
        <Discover />
        <HomeWeather />

        <section className="nc-reveal">
          <SectionHeading
            title="Para tener en cuenta"
            action={<SectionLink to="/mapa">Ver todos los avisos</SectionLink>}
          />
          {notices.length > 0 && (
            <div className="nc-priority">
              {notices.slice(0, 3).map((item) => (
                <PostCard key={`${item.type}-${item.ref}`} item={item} />
              ))}
            </div>
          )}
          {content.data && !notices.length && (
            <EmptyState
              title="No hay cierres de calle ni alertas publicadas"
              description="Puede haber situaciones que aún no conocemos. Si ves una, repórtala."
            />
          )}
        </section>

        <div className="nc-home-columns nc-reveal">
          <section>
            <SectionHeading
              title="Agenda próxima"
              action={<SectionLink to="/agenda">Ver agenda</SectionLink>}
            />
            {events.length > 0 && (
              <ol className="nc-event-list">
                {events.slice(0, 3).map((item) => (
                  <li key={item.ref}>
                    <EventRow item={item} />
                  </li>
                ))}
              </ol>
            )}
            {content.data && !events.length && (
              <EmptyState
                icon={<CalendarDays />}
                title="Sin actividades publicadas"
                description="Aquí aparecerán los próximos eventos de la ciudad."
              />
            )}
          </section>
          <section>
            <SectionHeading
              title="Lo último de la ciudad"
              action={<SectionLink to="/explorar">Explorar temas</SectionLink>}
            />
            {recent.length > 0 && (
              <div className="nc-post-list">
                {recent.map((item) => (
                  <PostCard key={`${item.type}-${item.ref}`} item={item} />
                ))}
              </div>
            )}
            {content.data && !recent.length && (
              <EmptyState
                title="Aún no hay publicaciones"
                description={
                  district === ALL_DISTRICTS
                    ? "Aquí aparecerá lo que publique el equipo de NexoCiudad."
                    : "Prueba con todos los distritos."
                }
              />
            )}
          </section>
        </div>

        {/* Los destacados son de todo el departamento: no dependen del distrito elegido. */}
        <TourismStrip items={all} />

        {/* Publicidad: al final, después de todo lo útil, y solo si hay aliados vigentes. */}
        <AlliesStrip items={items} />
      </div>

      <DistrictLine items={content.data} />

      <section className="nc-cta">
        <div>
          <h2>¿Tienes información útil para tu comunidad?</h2>
          <p>Cuéntanos qué ves y dónde. El equipo lo revisa antes de publicar nada.</p>
        </div>
        <Button asChild size="lg" className="nc-report-button">
          <Link to="/reportar">
            <Plus />
            Reportar
          </Link>
        </Button>
      </section>
    </div>
  );
}

/** Un tema de la línea. El nodo va lleno si hay algo vigente, y el texto lo dice siempre. */
function LineStop({
  slug,
  label,
  text,
  state,
}: {
  slug?: string;
  label: string;
  text: string;
  state?: "is-on" | "is-off" | undefined;
}) {
  const body = (
    <>
      <span className="nc-line-node" aria-hidden="true" />
      <strong>{label}</strong>
      <span>{text}</span>
    </>
  );
  return (
    <li className={state}>
      {slug ? (
        <Link to="/categoria/$slug" params={{ slug }}>
          {body}
        </Link>
      ) : (
        <Link to="/agenda">{body}</Link>
      )}
    </li>
  );
}

/** «Sin novedades» solo si se pudo consultar: un fallo no es una ciudad tranquila. */
function PulseStop({
  name,
  label,
  items,
  content,
  now,
}: {
  name: PulseKey;
  label: string;
  items: CityItem[];
  content: ReturnType<typeof useCityContent>;
  now: number;
}) {
  const total = cityPulse(items, now)[name];
  return (
    <LineStop
      {...(name === "agenda" ? {} : { slug: name })}
      label={label}
      state={!content.data ? "is-off" : total ? "is-on" : undefined}
      text={
        content.data
          ? total
            ? pulseText[name](total)
            : "Sin novedades"
          : content.isError
            ? "No hay información reciente"
            : "Consultando…"
      }
    />
  );
}

function WeatherStop() {
  const { query, data } = useWeather();
  return (
    <LineStop
      slug="clima"
      label="Clima"
      state={data ? undefined : "is-off"}
      text={
        data
          ? `${formatTemp(data.temperature)} · ${conditionLabels[data.condition]}`
          : query.isPending
            ? "Consultando…"
            : "No hay información reciente"
      }
    />
  );
}

const discover = [
  { slug: "turismo", label: "Turismo", tone: "is-gold" },
  { slug: "eventos", label: "Eventos", tone: "is-lake" },
  { slug: "educacion", label: "Educación", tone: "is-navy" },
  { slug: "salud", label: "Salud", tone: "is-teal" },
  { slug: "obras", label: "Obras", tone: "is-amber" },
  { slug: "comercio", label: "Comercio", tone: "is-soft" },
];

function Discover() {
  const { getCategory } = useCatalogs();
  return (
    <section className="nc-discover nc-reveal">
      <SectionHeading
        title="Explora Huánuco"
        action={<SectionLink to="/explorar">Ver todos los temas</SectionLink>}
      />
      <ul>
        {discover.map(({ slug, label, tone }) => {
          const category = getCategory(slug);
          return (
            category && (
              <li key={slug}>
                <Link to="/categoria/$slug" params={{ slug }} className={tone}>
                  <span className="nc-discover-icon">
                    <CategoryIcon name={category.icon} />
                  </span>
                  <strong>{label}</strong>
                  <ArrowRight aria-hidden="true" />
                  <small>{category.description}</small>
                </Link>
              </li>
            )
          );
        })}
      </ul>
    </section>
  );
}

function EventRow({ item }: { item: CityItem }) {
  const day = item.days?.first ?? "";
  return (
    <ItemLink item={item} className="nc-event-row">
      <span className="nc-event-date" aria-hidden="true">
        <strong>{Number(day.slice(8))}</strong>
        {formatShortMonth(day)}
      </span>
      <span className="nc-event-copy">
        <strong>{item.title}</strong>
        <span>
          {item.district ?? "Toda la ciudad"} · {item.status}
        </span>
        <StatusTag tag={item.tag} />
      </span>
    </ItemLink>
  );
}

function DistrictLine({ items }: { items: CityItem[] | undefined }) {
  const now = useNow();
  const { setDistrict } = useCityDistrict();
  const { districts } = useCatalogs();
  return (
    <section className="nc-districts" aria-labelledby="distritos">
      <h2 id="distritos">Explora tu distrito</h2>
      <p>Elige uno para ver sus avisos. Lo recordaremos en este navegador.</p>
      <ul className="nc-line">
        {districts.map(({ name }) => {
          const total = (items ?? []).filter(
            (item) => isNotice(item, now) && item.district === name,
          );
          return (
            <li key={name} className={total.length ? "is-on" : undefined}>
              <Link to="/mapa" onClick={() => setDistrict(name)}>
                <span className="nc-line-node" aria-hidden="true" />
                <strong>{name}</strong>
                <span>
                  {items &&
                    (total.length
                      ? countOf(total.length, "aviso vigente", "avisos vigentes")
                      : "Sin avisos publicados")}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
