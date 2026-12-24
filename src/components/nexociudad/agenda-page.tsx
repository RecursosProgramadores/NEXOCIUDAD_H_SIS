import { useId, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CalendarX,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
  MapPinOff,
  Plus,
  Route as RouteIcon,
  Search,
  Sparkles,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  agendaItems,
  confirmationLabels,
  downloadIcs,
  emptyFilters,
  eventTypeLabels,
  filterAgenda,
  formatClock,
  isChristmasSeason,
  isMultiDay,
  isUpcoming,
  occursOn,
  PENDING_LOCATION,
  routeSummary,
  type AgendaFilters,
  type AgendaItem,
} from "@/lib/agenda";
import {
  formatCalendarDay,
  formatDay,
  formatMonth,
  formatShortMonth,
  getCalendarDays,
  moveCalendar,
  toLimaDay,
} from "@/lib/calendar";
import type { Confirmation, LoadedContent } from "@/lib/city-content";
import { ALL_DISTRICTS } from "@/lib/district-choice";
import { formatMoment } from "@/lib/calendar";
import {
  ContentStatus,
  EmptyState,
  PageTitle,
  SectionHeading,
  useCatalogs,
  useCityContent,
  useCityDistrict,
} from "./shared";

type View = "Mes" | "Semana";
const views: View[] = ["Mes", "Semana"];
const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const WEEKDAY_NAMES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const confirmationIcons: Record<Confirmation | "finished", typeof CalendarCheck> = {
  confirmed: CalendarCheck,
  pending_confirmation: CalendarClock,
  changed: CalendarClock,
  cancelled: CalendarX,
  finished: CalendarCheck,
};

export function ConfirmationBadge({ confirmation }: { confirmation: Confirmation | "finished" }) {
  const { label, tone } = confirmationLabels[confirmation];
  const Icon = confirmationIcons[confirmation];
  return (
    <span className={`nc-agenda-state is-${tone}`}>
      <Icon aria-hidden="true" />
      {label}
    </span>
  );
}

/** Enlace absoluto a la ficha, para el archivo de calendario. */
const eventUrl = (item: AgendaItem) => `${window.location.origin}/evento/${item.ref}`;

export function AddToCalendar({ item }: { item: AgendaItem }) {
  if (item.agenda?.cancelled) return null;
  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => downloadIcs(item, eventUrl(item))}
      aria-label={`Añadir al calendario: ${item.title}`}
    >
      <CalendarPlus />
      Añadir al calendario
    </Button>
  );
}

function timeLabel(item: AgendaItem) {
  const agenda = item.agenda;
  if (agenda?.allDay) return "Todo el día";
  const start = formatClock(agenda?.startsAt ?? item.date);
  return agenda?.endsAt && !isMultiDay(item) ? `${start} a ${formatClock(agenda.endsAt)}` : start;
}

function AgendaCard({ item }: { item: AgendaItem }) {
  const agenda = item.agenda;
  const confirmation = agenda?.confirmation ?? "pending_confirmation";
  const route = routeSummary(item);
  const first = item.days.first;
  const weekday = WEEKDAY_NAMES[new Date(`${first}T00:00:00Z`).getUTCDay()];
  const titleId = useId();
  return (
    <article
      className={`nc-agenda-card${agenda?.cancelled ? " is-cancelled" : ""}`}
      aria-labelledby={titleId}
    >
      <time className="nc-agenda-date" dateTime={first}>
        <span>{weekday}</span>
        <strong>{Number(first.slice(8))}</strong>
        <span>{formatShortMonth(first)}</span>
      </time>
      <div className="nc-agenda-card-body">
        <div className="nc-agenda-tags">
          <span className="nc-agenda-type">
            {eventTypeLabels[agenda?.eventType ?? "otro"] ?? "Actividad"}
          </span>
          <ConfirmationBadge confirmation={confirmation} />
          {isMultiDay(item) && (
            <span className="nc-agenda-type">Hasta el {formatDay(item.days.last)}</span>
          )}
        </div>
        <h3 id={titleId}>
          <Link to="/evento/$slug" params={{ slug: item.ref }}>
            {item.title}
          </Link>
        </h3>
        {agenda?.group && (
          <p className="nc-agenda-group">
            {agenda.group.name} ·{" "}
            <Link
              to="/cultura/$slug"
              params={{ slug: agenda.group.slug }}
              aria-label={`Conocer el evento: ${agenda.group.name}`}
            >
              Conocer el evento
            </Link>
          </p>
        )}
        {agenda?.changeNote && (confirmation === "changed" || confirmation === "cancelled") && (
          <p className="nc-agenda-change">
            <strong>{confirmation === "cancelled" ? "Motivo:" : "Cambio:"}</strong>{" "}
            {agenda.changeNote}
          </p>
        )}
        <dl className="nc-agenda-facts">
          <div>
            <dt>Hora</dt>
            <dd>{timeLabel(item)}</dd>
          </div>
          <div>
            <dt>Lugar</dt>
            <dd>{agenda?.venue ?? agenda?.startPoint ?? "Por confirmar"}</dd>
          </div>
          <div>
            <dt>Distrito</dt>
            <dd>{item.district ?? "Toda la ciudad"}</dd>
          </div>
          {agenda?.organizer && (
            <div>
              <dt>Organiza</dt>
              <dd>{agenda.organizer}</dd>
            </div>
          )}
          {route && (
            <div className="is-wide">
              <dt>Recorrido</dt>
              <dd>{route}</dd>
            </div>
          )}
        </dl>
        <p className={`nc-agenda-location${item.point ? "" : " is-pending"}`}>
          {item.point ? (
            <>
              <MapPin aria-hidden="true" />
              {agenda?.route
                ? "Recorrido comprobado en el mapa"
                : "Ubicación comprobada en el mapa"}
            </>
          ) : (
            <>
              <MapPinOff aria-hidden="true" />
              {PENDING_LOCATION}
            </>
          )}
        </p>
        <div className="nc-agenda-actions">
          <Button asChild>
            <Link
              to="/evento/$slug"
              params={{ slug: item.ref }}
              aria-label={`Ver detalle: ${item.title}`}
            >
              Ver detalle
              <ChevronRight />
            </Link>
          </Button>
          <AddToCalendar item={item} />
          {item.source.url && (
            <a className="nc-agenda-source" href={item.source.url} rel="noopener noreferrer">
              Fuente: {item.source.name}
              <ExternalLink aria-hidden="true" />
            </a>
          )}
        </div>
        <p className="nc-agenda-updated">Actualizado el {item.updated}</p>
      </div>
    </article>
  );
}

/** Presentación especial de la temporada: una cuadrilla, varias fechas. */
function ChristmasProgram({ items, ready }: { items: AgendaItem[]; ready: boolean }) {
  const groups = useMemo(() => {
    const byGroup = new Map<string, { name: string; items: AgendaItem[] }>();
    for (const item of items) {
      const key = item.agenda?.group?.slug ?? item.ref;
      const name = item.agenda?.group?.name ?? item.title;
      byGroup.set(key, { name, items: [...(byGroup.get(key)?.items ?? []), item] });
    }
    return [...byGroup.entries()];
  }, [items]);
  return (
    <section className="nc-christmas" aria-labelledby="nc-navidad">
      <div className="nc-christmas-head">
        <p className="nc-eyebrow">
          <Sparkles aria-hidden="true" />
          TEMPORADA · DICIEMBRE A ENERO
        </p>
        <h2 id="nc-navidad">
          Navidad en Huánuco <span>· La Navidad eterna</span>
        </h2>
        <p>
          Las cuadrillas de negritos y las actividades navideñas, fecha por fecha. Cada presentación
          muestra su estado: no publicamos nada sin una fuente verificada.{" "}
          <Link to="/ruta-negritos" className="nc-route-inline">
            Conoce la Ruta de los Negritos
          </Link>
        </p>
      </div>
      {!ready ? null : groups.length === 0 ? (
        <div className="nc-christmas-empty">
          <p>
            <strong>Aún no hay presentaciones verificadas.</strong> Se publican cuando el equipo
            confirma la fecha, el lugar y la fuente.
          </p>
          <Link to="/agenda/registrar" className="nc-christmas-link">
            <Plus aria-hidden="true" />
            Registrar una cuadrilla o actividad cultural
          </Link>
        </div>
      ) : (
        <ul className="nc-christmas-groups">
          {groups.map(([key, group]) => (
            <li key={key}>
              <h3>{group.name}</h3>
              <ol>
                {group.items.map((item) => (
                  <li key={item.ref} className={item.agenda?.cancelled ? "is-cancelled" : ""}>
                    <Link to="/evento/$slug" params={{ slug: item.ref }}>
                      <time dateTime={item.days.first}>{formatDay(item.days.first)}</time>
                      <span>
                        {timeLabel(item)} ·{" "}
                        {item.agenda?.startPoint ?? item.agenda?.venue ?? "Lugar por confirmar"}
                      </span>
                    </Link>
                    <ConfirmationBadge
                      confirmation={item.agenda?.confirmation ?? "pending_confirmation"}
                    />
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
}) {
  return (
    <label className="nc-agenda-field">
      <span>{label}</span>
      <span className="nc-select-wrap">
        <select value={value} onChange={(event) => onChange(event.target.value)}>
          {options.map(([optionValue, optionLabel]) => (
            <option key={optionValue} value={optionValue}>
              {optionLabel}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" />
      </span>
    </label>
  );
}

export function AgendaPage({
  initial,
  culture,
}: {
  initial?: LoadedContent;
  /** Ficha cultural cuyas fechas se muestran solas, desde «Ver en Agenda». */
  culture?: string | undefined;
}) {
  const { district } = useCityDistrict();
  const { categories, districts } = useCatalogs();
  const [filters, setFilters] = useState<AgendaFilters>({ ...emptyFilters, district });
  const [view, setView] = useState<View>("Mes");
  const [currentDay, setCurrentDay] = useState(() => toLimaDay(Date.now()));
  const [chosenDay, setChosenDay] = useState<string | null>(null);
  const content = useCityContent(initial);
  const now = content.dataUpdatedAt || Date.now();
  const all = useMemo(
    () => agendaItems(content.data ?? []).filter((item) => isUpcoming(item, now)),
    [content.data, now],
  );
  const shown = useMemo(
    () =>
      filterAgenda(all, filters).filter((item) => !culture || item.agenda?.group?.slug === culture),
    [all, filters, culture],
  );
  const cultureName = culture
    ? (all.find((item) => item.agenda?.group?.slug === culture)?.agenda?.group?.name ?? null)
    : null;
  const listed = chosenDay ? shown.filter((item) => occursOn(item, chosenDay)) : shown;
  const season = all.filter(isChristmasSeason);
  const ready = content.data !== undefined;
  const calendarDays = getCalendarDays(view === "Mes" ? "Mes" : "Semana", currentDay);
  const usedCategories = new Set(all.map((item) => item.category));
  const usedTypes = new Set(all.map((item) => item.agenda?.eventType ?? "otro"));
  const filtered =
    JSON.stringify({ ...filters, district: "" }) !==
      JSON.stringify({ ...emptyFilters, district: "" }) || filters.district !== ALL_DISTRICTS;
  const set = (patch: Partial<AgendaFilters>) =>
    setFilters((current) => ({ ...current, ...patch }));
  const period = view === "Mes" ? "mes" : "semana";

  return (
    <div className="nc-page nc-content-page nc-agenda-page">
      <PageTitle
        eyebrow="AGENDA CIUDADANA · HUÁNUCO"
        title="Qué pasa, cuándo y dónde."
        description="Actividades culturales, religiosas y comunitarias de Huánuco, Amarilis y Pillco Marca. Solo publicamos lo que el equipo revisó."
        action={
          <Button asChild variant="outline">
            <Link to="/agenda/registrar">
              <Plus />
              Registrar una actividad
            </Link>
          </Button>
        }
      />
      <ContentStatus content={content} />

      {culture ? (
        <p className="nc-agenda-culture" role="status">
          <span>
            Mostrando las fechas de <strong>{cultureName ?? "esta ficha cultural"}</strong>.
          </span>
          <Link to="/cultura/$slug" params={{ slug: culture }}>
            Conocer el evento
          </Link>
          <Link to="/agenda">Ver toda la agenda</Link>
        </p>
      ) : (
        <ChristmasProgram items={season} ready={ready} />
      )}

      <form
        className="nc-agenda-filters"
        role="search"
        aria-label="Filtrar la agenda"
        onSubmit={(event) => event.preventDefault()}
      >
        <label className="nc-agenda-field nc-agenda-search">
          <span>Buscar</span>
          <span className="nc-select-wrap">
            <Search aria-hidden="true" />
            <input
              type="search"
              value={filters.q}
              maxLength={80}
              placeholder="Cuadrilla, lugar u organizador"
              onChange={(event) => set({ q: event.target.value })}
            />
          </span>
        </label>
        <Select
          label="Distrito"
          value={filters.district}
          onChange={(value) => set({ district: value })}
          options={[
            [ALL_DISTRICTS, "Todos"],
            ...districts.map((item): [string, string] => [item.name, item.name]),
          ]}
        />
        <Select
          label="Categoría"
          value={filters.category}
          onChange={(value) => set({ category: value })}
          options={[
            ["", "Todas"],
            ...categories
              .filter((item) => usedCategories.has(item.slug))
              .map((item): [string, string] => [item.slug, item.shortTitle]),
          ]}
        />
        <Select
          label="Tipo de actividad"
          value={filters.type}
          onChange={(value) => set({ type: value })}
          options={[
            ["", "Todos"],
            ...Object.entries(eventTypeLabels).filter(([value]) => usedTypes.has(value)),
          ]}
        />
        {filtered && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => setFilters({ ...emptyFilters, district: ALL_DISTRICTS })}
          >
            <X />
            Quitar filtros
          </Button>
        )}
      </form>
      <p className="nc-agenda-count" role="status">
        {ready &&
          (shown.length === 1 ? "1 actividad" : `${shown.length} actividades`) +
            (filtered ? " con estos filtros" : "")}
      </p>

      <section className="nc-agenda-calendar" aria-labelledby="nc-calendario">
        <h2 id="nc-calendario" className="sr-only">
          Calendario
        </h2>
        <div className="nc-calendar-toolbar">
          <div className="nc-calendar-date">
            <CalendarDays aria-hidden="true" />
            <strong aria-live="polite">{formatMonth(currentDay)}</strong>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={`Ver ${period} anterior`}
              onClick={() => setCurrentDay(moveCalendar(view, currentDay, -1))}
            >
              <ChevronLeft />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={`Ver ${period} siguiente`}
              onClick={() => setCurrentDay(moveCalendar(view, currentDay, 1))}
            >
              <ChevronRight />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setCurrentDay(toLimaDay(Date.now()))}
            >
              Hoy
            </Button>
          </div>
          <div className="nc-view-switch" role="group" aria-label="Vista del calendario">
            {views.map((item) => (
              <Button
                key={item}
                type="button"
                size="sm"
                variant={view === item ? "secondary" : "ghost"}
                aria-pressed={view === item}
                onClick={() => setView(item)}
              >
                {item}
              </Button>
            ))}
          </div>
        </div>
        <div className={`nc-agenda-grid is-${view === "Mes" ? "month" : "week"}`}>
          {WEEKDAYS.map((day) => (
            <span key={day} className="nc-agenda-weekday" aria-hidden="true">
              {day}
            </span>
          ))}
          {calendarDays.map((day, index) => {
            if (!day) return <span key={`vacio-${index}`} className="nc-agenda-day is-blank" />;
            const events = shown.filter((item) => occursOn(item, day));
            const today = day === toLimaDay(Date.now());
            return (
              <div
                key={day}
                className={`nc-agenda-day${today ? " is-today" : ""}${day === chosenDay ? " is-chosen" : ""}`}
              >
                <button
                  type="button"
                  className="nc-agenda-daybtn"
                  aria-pressed={day === chosenDay}
                  aria-label={`${formatDay(day)}${today ? ", hoy" : ""}: ${
                    events.length === 1 ? "1 actividad" : `${events.length} actividades`
                  }`}
                  onClick={() => setChosenDay(day === chosenDay ? null : day)}
                >
                  <time dateTime={day}>
                    {view === "Mes" ? Number(day.slice(8)) : formatCalendarDay(day)}
                  </time>
                  {events.length > 0 && <i aria-hidden="true">{events.length}</i>}
                </button>
                {events.slice(0, view === "Mes" ? 2 : 6).map((item) => (
                  <Link
                    key={item.ref}
                    to="/evento/$slug"
                    params={{ slug: item.ref }}
                    className={`nc-agenda-chip is-${confirmationLabels[item.agenda?.confirmation ?? "pending_confirmation"].tone}`}
                  >
                    {view === "Semana" && !item.agenda?.allDay && (
                      <b>{formatClock(item.agenda?.startsAt ?? item.date)}</b>
                    )}
                    {item.title}
                  </Link>
                ))}
                {view === "Mes" && events.length > 2 && (
                  <span className="nc-agenda-more">y {events.length - 2} más</span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="nc-agenda-list" aria-labelledby="nc-proximas">
        <SectionHeading
          title={chosenDay ? `Actividades del ${formatDay(chosenDay)}` : "Próximas actividades"}
          action={
            chosenDay ? (
              <Button type="button" variant="ghost" onClick={() => setChosenDay(null)}>
                Ver todas
              </Button>
            ) : undefined
          }
        />
        <span id="nc-proximas" className="sr-only">
          Lista de actividades
        </span>
        {!ready ? null : listed.length === 0 ? (
          <EmptyState
            icon={<CalendarDays />}
            title={
              all.length === 0 ? "Todavía no hay actividades publicadas" : "Nada con estos filtros"
            }
            description={
              all.length === 0
                ? "Aquí aparecerán las actividades que el equipo apruebe. Si organizas una, regístrala para que la revisemos."
                : chosenDay
                  ? "Ese día no hay actividades. Elige otro día o mira todas."
                  : "Prueba con otro distrito, otra categoría o quita los filtros."
            }
          />
        ) : (
          <div className="nc-agenda-cards">
            {listed.map((item) => (
              <AgendaCard key={item.ref} item={item} />
            ))}
          </div>
        )}
      </section>

      <p className="nc-caveat">
        <RouteIcon aria-hidden="true" />
        Confirma la fecha, la hora y el recorrido con quien organiza antes de asistir.
        {content.dataUpdatedAt > 0 && (
          <>
            {" "}
            Información actualizada el {formatMoment(new Date(content.dataUpdatedAt).toISOString())}
            .
          </>
        )}
      </p>
    </div>
  );
}
