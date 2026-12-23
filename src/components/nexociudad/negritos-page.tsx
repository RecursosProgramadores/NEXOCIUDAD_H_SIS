import { useId, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  ChevronDown,
  Clock,
  ExternalLink,
  MapPin,
  Music2,
  Plus,
  Search,
} from "lucide-react";

import { useNow } from "@/hooks/use-now";
import type { AgendaItem } from "@/lib/agenda";
import type { LoadedContent } from "@/lib/city-content";
import {
  activitiesFor,
  filterRoute,
  NEGRITOS_HERITAGE_URL,
  NEGRITOS_NOTICE,
  NO_DISTRICT,
  organizationStatus,
  periodFor,
  type CultureItem,
  type LoadedCulture,
} from "@/lib/culture";
import { CAST_LICENSE_URL, NEGRITOS_CAST_UNTIL, negritosCast } from "@/lib/negritos-cast";
import { CultureImage } from "./culture-page";
import { ContentStatus, EmptyState, SectionHeading } from "./shared";
import { useAgendaActivities, useCulture } from "./use-culture";

export function NegritosCard({
  item,
  activities,
}: {
  item: CultureItem;
  activities: AgendaItem[];
}) {
  const titleId = useId();
  const own = activitiesFor(activities, item.slug);
  const state = organizationStatus(item);
  const where = [item.neighborhood, item.district].filter(Boolean).join(" · ");
  return (
    <article className="nc-culture-card" aria-labelledby={titleId}>
      <CultureImage item={item} />
      <div className="nc-culture-body">
        <p className={`nc-route-state${state.confirmed ? " is-confirmed" : ""}`}>
          {state.confirmed ? <BadgeCheck aria-hidden="true" /> : <Clock aria-hidden="true" />}
          {state.label}
        </p>
        <h3 id={titleId}>
          <Link to="/cultura/$slug" params={{ slug: item.slug }}>
            {item.name}
          </Link>
        </h3>
        <p className="nc-culture-summary">{item.summary}</p>
        <ul className="nc-culture-meta">
          <li>
            <MapPin aria-hidden="true" />
            {where || "Barrio y distrito por confirmar"}
          </li>
          <li>
            <CalendarDays aria-hidden="true" />
            {periodFor(item, own) ?? "Fecha por confirmar"}
          </li>
        </ul>
        <div className="nc-culture-actions">
          <Link
            to="/cultura/$slug"
            params={{ slug: item.slug }}
            className="nc-culture-link"
            aria-label={`Ver ficha: ${item.name}`}
          >
            Ver ficha
            <ArrowRight aria-hidden="true" />
          </Link>
          {own.length > 0 && (
            <Link
              to="/agenda"
              search={{ cultura: item.slug }}
              className="nc-culture-link is-secondary"
              aria-label={`Ver en Agenda: ${item.name}`}
            >
              Ver en Agenda
            </Link>
          )}
          {item.source.url && (
            <a
              href={item.source.url}
              rel="noopener noreferrer"
              className="nc-culture-link is-secondary"
              aria-label={`Fuente de ${item.name}: ${item.source.name}`}
            >
              Fuente
              <ExternalLink aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

/** Personajes con foto. Solo durante la temporada. */
function NegritosCast() {
  const now = useNow(60_000);
  if (now >= NEGRITOS_CAST_UNTIL) return null;
  return (
    <section className="nc-route-cast">
      <SectionHeading title="Quién es quién en la cuadrilla" />
      <ul>
        {negritosCast.map((member) => (
          <li key={member.name}>
            <figure>
              <img src={member.image} alt={member.alt} width={720} height={720} loading="lazy" />
              <figcaption>
                {member.reference ? "Foto referencial: " : "Foto: "}
                <a
                  href={member.source}
                  rel="noopener noreferrer"
                  aria-label={`Foto original de ${member.name}, de ${member.author}`}
                >
                  {member.author}
                </a>
              </figcaption>
            </figure>
            <h3>{member.name}</h3>
            <p>{member.role}</p>
          </li>
        ))}
      </ul>
      <p className="nc-route-cast-credit">
        Fotos de Wikimedia Commons, recortadas, con licencia{" "}
        <a href={CAST_LICENSE_URL} rel="license noopener noreferrer">
          CC BY-SA 4.0
        </a>
        . Las referenciales muestran a un danzante de la cuadrilla sin confirmar su cargo.
      </p>
    </section>
  );
}

export function NegritosPage({
  initial,
  initialCulture,
}: {
  initial?: LoadedContent;
  initialCulture?: LoadedCulture;
}) {
  const culture = useCulture(initialCulture);
  const { activities } = useAgendaActivities(initial);
  const [q, setQ] = useState("");
  const [district, setDistrict] = useState("");
  const items = (culture.data ?? []).filter((item) => item.negritos);
  const filtered = q.trim() !== "" || district !== "";
  const featured = items
    .filter((item) => item.featured !== null)
    .sort((a, b) => (a.featured ?? 0) - (b.featured ?? 0))
    .slice(0, 3);
  const showFeatured = featured.length > 0 && !filtered && items.length > featured.length;
  const shown = filterRoute(items, { q, district }).filter(
    (item) => !showFeatured || !featured.includes(item),
  );
  const districts = [...new Set(items.flatMap((item) => item.district ?? []))].sort((a, b) =>
    a.localeCompare(b, "es"),
  );
  const card = (item: CultureItem) => (
    <NegritosCard key={item.slug} item={item} activities={activities} />
  );

  return (
    <div className="nc-page nc-content-page nc-route-page">
      <header className="nc-christmas nc-route-hero">
        <div className="nc-christmas-head">
          <h1>
            Ruta de los Negritos <span>de Huánuco</span>
          </h1>
          <p>
            Entre el 24 de diciembre y el 19 de enero, las cofradías de los barrios sacan a sus
            cuadrillas a bailar para el Niño Jesús. La danza es Patrimonio Cultural de la Nación
            desde 2021.
          </p>
          <a href={NEGRITOS_HERITAGE_URL} rel="noopener noreferrer" className="nc-route-inline">
            Leer la resolución en El Peruano
            <ExternalLink aria-hidden="true" />
          </a>
        </div>
      </header>

      <p className="nc-route-notice">
        {NEGRITOS_NOTICE} Este directorio no es un registro oficial del Estado.
      </p>
      <ContentStatus content={culture} />

      {showFeatured && (
        <section>
          <SectionHeading title="Cuadrillas destacadas" />
          <div className="nc-culture-grid">{featured.map(card)}</div>
        </section>
      )}

      <section>
        <SectionHeading title="Cofradías y cuadrillas" />
        {culture.data && items.length === 0 ? (
          <EmptyState
            icon={<Music2 />}
            title="Estamos confirmando las primeras fichas"
            description="Cada cofradía aparecerá aquí cuando el equipo revise sus datos y su fuente."
          />
        ) : (
          items.length > 0 && (
            <>
              <form
                className="nc-culture-filter-row nc-culture-filters"
                role="search"
                aria-label="Buscar cuadrillas"
                onSubmit={(event) => event.preventDefault()}
              >
                <label className="nc-agenda-field nc-agenda-search">
                  <span>Buscar</span>
                  <span className="nc-select-wrap">
                    <Search aria-hidden="true" />
                    <input
                      type="search"
                      value={q}
                      maxLength={80}
                      placeholder="Cuadrilla, cofradía o barrio…"
                      onChange={(event) => setQ(event.target.value)}
                    />
                  </span>
                </label>
                <label className="nc-agenda-field">
                  <span>Distrito</span>
                  <span className="nc-select-wrap">
                    <select value={district} onChange={(event) => setDistrict(event.target.value)}>
                      <option value="">Todos</option>
                      {districts.map((name) => (
                        <option key={name}>{name}</option>
                      ))}
                      {items.some((item) => !item.district) && (
                        <option value={NO_DISTRICT}>Por confirmar</option>
                      )}
                    </select>
                    <ChevronDown aria-hidden="true" />
                  </span>
                </label>
              </form>
              <p className="nc-agenda-count" role="status">
                {shown.length === 1 ? "1 cuadrilla" : `${shown.length} cuadrillas`}
                {filtered ? " con estos filtros" : showFeatured ? " más" : ""}
              </p>
              {shown.length ? (
                <div className="nc-culture-grid">{shown.map(card)}</div>
              ) : (
                <EmptyState
                  title="Ninguna cuadrilla con estos filtros"
                  description="Prueba con otro nombre o elige todos los distritos."
                />
              )}
            </>
          )
        )}
      </section>

      <NegritosCast />

      <section className="nc-route-join">
        <div>
          <h2>¿Eres de una cofradía?</h2>
          <p>Envíanos tus fechas y tu recorrido. El equipo los revisa antes de publicarlos.</p>
        </div>
        <Link to="/agenda/registrar" className="nc-christmas-link">
          <Plus aria-hidden="true" />
          Registrar una presentación
        </Link>
      </section>
    </div>
  );
}
