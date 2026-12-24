import { useId, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  MapPin,
  Music2,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { agendaItems, isUpcoming, type AgendaItem } from "@/lib/agenda";
import { formatDay } from "@/lib/calendar";
import type { LoadedContent } from "@/lib/city-content";
import {
  activitiesFor,
  cultureQuery,
  cultureTypeLabels,
  emptyCultureFilters,
  filterCulture,
  periodFor,
  type CultureFilters,
  type CultureItem,
  type LoadedCulture,
} from "@/lib/culture";
import { ALL_DISTRICTS } from "@/lib/district-choice";
import { ConfirmationBadge } from "./agenda-page";
import { useAgendaActivities, useCulture } from "./use-culture";
import {
  ContentStatus,
  EmptyState,
  PageTitle,
  SectionHeading,
  useCatalogs,
  useCityContent,
} from "./shared";

/** Imagen con licencia o, si no hay, un fondo de marca: nunca una foto de relleno. */
export function CultureImage({ item, large = false }: { item: CultureItem; large?: boolean }) {
  if (!item.image)
    return (
      <div className={`nc-culture-media is-empty${large ? " is-large" : ""}`} aria-hidden="true">
        <Music2 />
        <span>{cultureTypeLabels[item.type] ?? "Cultura"}</span>
      </div>
    );
  // Muchas cuadrillas usan su escudo o su afiche: se ve entero, sobre su propio fondo difuminado.
  if (item.negritos)
    return (
      <figure className="nc-culture-media is-whole">
        <div>
          <img src={item.image.url} alt="" aria-hidden="true" loading="lazy" decoding="async" />
          <img src={item.image.url} alt={item.image.alt} loading="lazy" decoding="async" />
        </div>
        <figcaption>Foto: {item.image.author}</figcaption>
      </figure>
    );
  return (
    <figure className={`nc-culture-media${large ? " is-large" : ""}`}>
      <img
        src={item.image.url}
        alt={item.image.alt}
        loading={large ? "eager" : "lazy"}
        decoding="async"
      />
      <figcaption>
        Foto: {item.image.author}, {item.image.license}
      </figcaption>
    </figure>
  );
}

export function CultureCard({
  item,
  activities,
  large = false,
}: {
  item: CultureItem;
  activities: AgendaItem[];
  large?: boolean;
}) {
  const titleId = useId();
  const own = activitiesFor(activities, item.slug);
  const period = periodFor(item, own);
  const where = [item.neighborhood, item.district ?? "Toda la ciudad"].filter(Boolean).join(" · ");
  const Heading = large ? "h2" : "h3";
  return (
    <article
      className={`nc-culture-card${large ? " is-large" : ""}${item.status === "cancelled" ? " is-cancelled" : ""}`}
      aria-labelledby={titleId}
    >
      <CultureImage item={item} large={large} />
      <div className="nc-culture-body">
        <div className="nc-agenda-tags">
          <span className="nc-culture-tag">{cultureTypeLabels[item.type] ?? "Cultura"}</span>
          <ConfirmationBadge confirmation={item.status} />
        </div>
        <Heading id={titleId}>
          <Link to="/cultura/$slug" params={{ slug: item.slug }}>
            {item.name}
          </Link>
        </Heading>
        <p className="nc-culture-summary">{item.summary}</p>
        {item.changeNote && (item.status === "changed" || item.status === "cancelled") && (
          <p className="nc-agenda-change">
            <strong>{item.status === "cancelled" ? "Motivo:" : "Cambio:"}</strong> {item.changeNote}
          </p>
        )}
        <ul className="nc-culture-meta">
          <li>
            <MapPin aria-hidden="true" />
            {where}
          </li>
          <li>
            <CalendarDays aria-hidden="true" />
            {period ?? "Fechas por confirmar"}
          </li>
        </ul>
        <div className="nc-culture-actions">
          <Link
            to="/cultura/$slug"
            params={{ slug: item.slug }}
            className="nc-culture-link"
            aria-label={`Ver historia: ${item.name}`}
          >
            Ver historia
            <ArrowRight aria-hidden="true" />
          </Link>
          {own.length > 0 && (
            <Link
              to="/agenda"
              search={{ cultura: item.slug }}
              className="nc-culture-link is-secondary"
              aria-label={`Ver en Agenda: ${item.name}, ${own.length === 1 ? "1 fecha" : `${own.length} fechas`}`}
            >
              Ver en Agenda ({own.length})
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

function ChristmasCulture({
  items,
  activities,
}: {
  items: CultureItem[];
  activities: AgendaItem[];
}) {
  return (
    <section className="nc-christmas nc-christmas-culture" aria-labelledby="nc-navidad-cultura">
      <div className="nc-christmas-head">
        <p className="nc-eyebrow">
          <Sparkles aria-hidden="true" />
          TEMPORADA · CUADRILLAS DE NEGRITOS
        </p>
        <h2 id="nc-navidad-cultura">
          Navidad en Huánuco <span>· La Navidad eterna</span>
        </h2>
        <p>
          Las cuadrillas, su historia y cada una de sus presentaciones. Las fechas se actualizan en
          la Agenda.
        </p>
      </div>
      <ul className="nc-christmas-groups">
        {items.map((item) => {
          const own = activitiesFor(activities, item.slug);
          return (
            <li key={item.slug}>
              <h3>
                <Link to="/cultura/$slug" params={{ slug: item.slug }}>
                  {item.name}
                </Link>
              </h3>
              <p className="nc-christmas-where">
                {[item.neighborhood, item.district, item.organizer].filter(Boolean).join(" · ")}
              </p>
              {own.length ? (
                <ol>
                  {own.slice(0, 4).map((activity) => (
                    <li
                      key={activity.ref}
                      className={activity.agenda?.cancelled ? "is-cancelled" : ""}
                    >
                      <Link to="/evento/$slug" params={{ slug: activity.ref }}>
                        <time dateTime={activity.days.first}>{formatDay(activity.days.first)}</time>
                        <span>
                          {activity.agenda?.startPoint ??
                            activity.agenda?.venue ??
                            "Lugar por confirmar"}
                        </span>
                      </Link>
                      <ConfirmationBadge
                        confirmation={activity.agenda?.confirmation ?? "pending_confirmation"}
                      />
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="nc-christmas-where">Sin presentaciones publicadas todavía.</p>
              )}
              {own.length > 0 && (
                <Link to="/agenda" search={{ cultura: item.slug }} className="nc-christmas-link">
                  Ver sus {own.length === 1 ? "fecha" : `${own.length} fechas`} en la Agenda
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function NegritosBanner({ count }: { count: number }) {
  return (
    <section className="nc-christmas nc-route-banner" aria-labelledby="nc-ruta-banner">
      <div className="nc-christmas-head">
        <h2 id="nc-ruta-banner">
          Ruta de los Negritos <span>de Huánuco</span>
        </h2>
        <p>La danza, sus personajes y el directorio de cofradías y cuadrillas.</p>
      </div>
      <Link to="/ruta-negritos" className="nc-christmas-link">
        {count > 0
          ? `Ver ${count === 1 ? "la cuadrilla" : `las ${count} cuadrillas`}`
          : "Conocer la ruta"}
        <ArrowRight aria-hidden="true" />
      </Link>
    </section>
  );
}

export function CulturePage({
  initial,
  initialCulture,
}: {
  initial?: LoadedContent;
  initialCulture?: LoadedCulture;
}) {
  const culture = useCulture(initialCulture);
  const { activities } = useAgendaActivities(initial);
  const { districts } = useCatalogs();
  const [filters, setFilters] = useState<CultureFilters>(emptyCultureFilters);
  const items = useMemo(() => culture.data ?? [], [culture.data]);
  const featured = items
    .filter((item) => item.featured !== null)
    .sort((a, b) => (a.featured ?? 0) - (b.featured ?? 0));
  // La ruta tiene su propia página: aquí solo se presenta, para no llenar la portada de cuadrillas.
  const route = items.filter((item) => item.negritos);
  const christmas = items.filter((item) => item.christmas && !item.negritos);
  const types = Object.entries(cultureTypeLabels).filter(([value]) =>
    items.some((item) => item.type === value),
  );
  const filtered = filters.q !== "" || filters.type !== "" || filters.district !== ALL_DISTRICTS;
  const shown = filterCulture(items, filters).filter((item) => filtered || !item.negritos);
  const set = (patch: Partial<CultureFilters>) =>
    setFilters((current) => ({ ...current, ...patch }));
  const upcoming = activities.slice(0, 4);
  const ready = culture.data !== undefined;

  return (
    <div className="nc-page nc-content-page nc-culture-page">
      <PageTitle
        eyebrow="EVENTOS · HUÁNUCO"
        title="Eventos y cultura"
        description="Encuentros, cultura y actividades para compartir."
        action={
          <Button asChild variant="outline">
            <Link to="/agenda/registrar">
              <Plus />
              Sugerir una actividad
            </Link>
          </Button>
        }
      />
      <ContentStatus content={culture} />

      <NegritosBanner count={route.length} />

      {ready && items.length === 0 ? (
        <EmptyState
          heading="h2"
          icon={<Music2 />}
          title="Aún no hay contenido"
          description="Aquí aparecerá lo que publique el equipo de NexoCiudad sobre este tema."
        />
      ) : (
        ready && (
          <>
            {featured.length > 0 && !filtered && (
              <section className="nc-culture-featured" aria-labelledby="nc-destacados">
                <h2 id="nc-destacados" className="sr-only">
                  Destacados
                </h2>
                <CultureCard item={featured[0]!} activities={activities} large />
                {featured.length > 1 && (
                  <div className="nc-culture-featured-side">
                    {featured.slice(1, 3).map((item) => (
                      <CultureCard key={item.slug} item={item} activities={activities} />
                    ))}
                  </div>
                )}
              </section>
            )}

            {christmas.length > 0 && !filtered && (
              <ChristmasCulture items={christmas} activities={activities} />
            )}

            <form
              className="nc-culture-filters"
              role="search"
              aria-label="Filtrar eventos y cultura"
              onSubmit={(event) => event.preventDefault()}
            >
              <div className="nc-culture-chips" role="group" aria-label="Categoría cultural">
                <button
                  type="button"
                  aria-pressed={filters.type === ""}
                  onClick={() => set({ type: "" })}
                >
                  Todo
                </button>
                {types.map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={filters.type === value}
                    onClick={() => set({ type: filters.type === value ? "" : value })}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="nc-culture-filter-row">
                <label className="nc-agenda-field nc-agenda-search">
                  <span>Buscar</span>
                  <span className="nc-select-wrap">
                    <Search aria-hidden="true" />
                    <input
                      type="search"
                      value={filters.q}
                      maxLength={80}
                      placeholder="Festividad, cuadrilla, barrio…"
                      onChange={(event) => set({ q: event.target.value })}
                    />
                  </span>
                </label>
                <label className="nc-agenda-field">
                  <span>Distrito</span>
                  <span className="nc-select-wrap">
                    <select
                      value={filters.district}
                      onChange={(event) => set({ district: event.target.value })}
                    >
                      <option value={ALL_DISTRICTS}>Todos</option>
                      {districts.map((item) => (
                        <option key={item.slug} value={item.name}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown aria-hidden="true" />
                  </span>
                </label>
                {filtered && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setFilters(emptyCultureFilters)}
                  >
                    <X />
                    Quitar filtros
                  </Button>
                )}
              </div>
            </form>
            <p className="nc-agenda-count" role="status">
              {!filtered && route.length > 0 && "Además de la Ruta de los Negritos: "}
              {shown.length === 1 ? "1 ficha" : `${shown.length} fichas`}
              {filtered ? " con estos filtros" : ""}
            </p>

            {shown.length === 0 && !filtered ? null : shown.length === 0 ? (
              <EmptyState
                heading="h2"
                title="Nada con estos filtros"
                description="Prueba con otra categoría, otro distrito o quita los filtros."
              />
            ) : (
              <div className="nc-culture-grid">
                {shown.map((item) => (
                  <CultureCard key={item.slug} item={item} activities={activities} />
                ))}
              </div>
            )}
          </>
        )
      )}

      {upcoming.length > 0 && (
        <section className="nc-culture-upcoming" aria-labelledby="nc-pronto">
          <SectionHeading
            title="Próximamente en la Agenda"
            action={
              <Link to="/agenda" className="nc-text-link">
                Ver la agenda completa
                <ArrowRight aria-hidden="true" />
              </Link>
            }
          />
          <span id="nc-pronto" className="sr-only">
            Próximamente en la Agenda
          </span>
          <ul>
            {upcoming.map((item) => (
              <li key={item.ref}>
                <Link to="/evento/$slug" params={{ slug: item.ref }}>
                  <time dateTime={item.days.first}>{formatDay(item.days.first)}</time>
                  <strong>{item.title}</strong>
                  <span>{item.agenda?.venue ?? item.district ?? "Toda la ciudad"}</span>
                </Link>
                <ConfirmationBadge
                  confirmation={item.agenda?.confirmation ?? "pending_confirmation"}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
