import { useId } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Lightbulb,
  MapPin,
  MapPinOff,
  Megaphone,
  MessageSquareReply,
  MessagesSquare,
  ShieldCheck,
  Siren,
  TriangleAlert,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { filterByCategory, type LoadedContent } from "@/lib/city-content";
import {
  filterCommunity,
  kindInfo,
  locationNote,
  publicKinds,
  publicStatuses,
  publicStatusParam,
  type CommunityFilters,
  type CommunityItem,
} from "@/lib/community";
import {
  ContentStatus,
  EmptyState,
  PageTitle,
  PostCard,
  SectionHeading,
  StatusTag,
  useCatalogs,
  useCityContent,
} from "./shared";

const actions = [
  { tipo: "reporte", label: "Reportar un problema", icon: TriangleAlert },
  { tipo: "idea", label: "Compartir una idea", icon: Lightbulb },
  { tipo: "aviso", label: "Publicar un aviso comunitario", icon: Megaphone },
] as const;

export function CommunityPage({
  initial,
  filters,
  onChange,
}: {
  initial?: LoadedContent;
  filters: CommunityFilters;
  onChange: (filters: CommunityFilters) => void;
}) {
  const id = useId();
  const content = useCityContent(initial);
  const { districts } = useCatalogs();
  const all = filterCommunity(content.data ?? [], {});
  const results = filterCommunity(all, filters, districts);
  const filtering = Object.values(filters).some((value) => value !== undefined);
  const news = filterByCategory(content.data ?? [], "comunidad").filter(
    (item) => item.type !== "community",
  );
  return (
    <div className="nc-page nc-content-page nc-community-page">
      <PageTitle
        title="Comunidad y reportes"
        description="Ideas y reportes ciudadanos para cuidar el barrio."
      />
      <section className="nc-participate" aria-label="Participa">
        <p>Tu información ayuda a entender y mejorar cada barrio de Huánuco.</p>
        <div>
          {actions.map(({ tipo, label, icon: Icon }) => (
            <Button key={tipo} asChild variant={tipo === "reporte" ? "default" : "outline"}>
              <Link to="/reportar" search={{ tipo }}>
                <Icon aria-hidden="true" />
                {label}
              </Link>
            </Button>
          ))}
        </div>
        <Link to="/seguimiento" reloadDocument className="nc-text-link">
          Ya envié algo: ver cómo va
          <ArrowRight aria-hidden="true" />
        </Link>
      </section>
      <p className="nc-tour-notice">
        <Siren aria-hidden="true" />
        <span>
          NexoCiudad no atiende emergencias. Ante un peligro inmediato, llama al{" "}
          <a href="tel:105">105</a> o al <a href="tel:116">116</a>.
        </span>
      </p>
      <h2 className="sr-only">Participaciones publicadas</h2>
      <ContentStatus content={content} />
      {all.length > 0 && (
        <>
          <div className="nc-list-tools nc-community-tools">
            <div className="nc-filter-chips" role="group" aria-label="Tipo de participación">
              {[undefined, ...publicKinds].map((kind) => {
                const value = kind && kindInfo[kind].param;
                const active = filters.participacion === value;
                return (
                  <Button
                    key={value ?? "todo"}
                    type="button"
                    size="sm"
                    variant={active ? "default" : "outline"}
                    aria-pressed={active}
                    onClick={() => onChange({ ...filters, participacion: value })}
                  >
                    {kind ? kindInfo[kind].plural : "Todo"}
                  </Button>
                );
              })}
            </div>
            <span className="nc-select-wrap">
              <label htmlFor={`${id}-distrito`} className="sr-only">
                Distrito
              </label>
              <select
                id={`${id}-distrito`}
                value={filters.distrito ?? ""}
                onChange={(event) =>
                  onChange({ ...filters, distrito: event.target.value || undefined })
                }
              >
                <option value="">Todos los distritos</option>
                {districts.map(({ slug, name }) => (
                  <option key={slug} value={slug}>
                    {name}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" />
            </span>
            <span className="nc-select-wrap">
              <label htmlFor={`${id}-estado`} className="sr-only">
                Estado
              </label>
              <select
                id={`${id}-estado`}
                value={filters.estado ?? ""}
                onChange={(event) =>
                  onChange({
                    ...filters,
                    estado: publicStatusParam(event.target.value),
                  })
                }
              >
                <option value="">Todos los estados</option>
                {Object.values(publicStatuses).map(({ param, name }) => (
                  <option key={param} value={param}>
                    {name}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" />
            </span>
          </div>
          <p className="nc-results-count" role="status">
            {results.length} {results.length === 1 ? "participación" : "participaciones"}
            {filtering && (
              <Button type="button" variant="link" onClick={() => onChange({})}>
                Quitar filtros
              </Button>
            )}
          </p>
          {results.length > 0 ? (
            <ul className="nc-community-list">
              {results.map((item) => (
                <li key={item.ref}>
                  <CommunityCard item={item} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No hay participaciones con estos filtros"
              description="Prueba con otro tipo, otro distrito u otro estado."
            />
          )}
        </>
      )}
      {content.data && all.length === 0 && (
        <EmptyState
          title="Todavía no hay participaciones publicadas"
          description="Cuando el equipo apruebe la primera, aparecerá aquí con su estado y la respuesta que se dio. Puedes ser quien la envíe."
          icon={<MessagesSquare />}
        />
      )}
      <p className="nc-community-privacy">
        <ShieldCheck aria-hidden="true" />
        <span>
          Aquí solo hay resúmenes escritos por el equipo. Nunca publicamos tu nombre, tu teléfono ni
          las fotos que envías. <Link to="/privacidad">Cómo cuidamos tus datos</Link>
        </span>
      </p>
      {news.length > 0 && (
        <section>
          <SectionHeading title="Más sobre la comunidad" />
          <div className="nc-post-list nc-post-list--wide">
            {news.map((item) => (
              <PostCard key={`${item.type}-${item.ref}`} item={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function CommunityCard({ item }: { item: CommunityItem }) {
  const { community } = item;
  return (
    <article className={`nc-community-card is-${community.status}`}>
      <p className="nc-job-kicker">
        {kindInfo[community.kind].name} · {community.topic}
        <StatusTag tag={item.tag} />
      </p>
      <h2>
        <Link to="/comunidad/$slug" params={{ slug: item.ref }}>
          {item.title}
        </Link>
      </h2>
      <p>{item.summary}</p>
      {community.response && <TeamResponse text={community.response} />}
      <ul className="nc-job-facts">
        <li>
          <MapPin aria-hidden="true" />
          {item.district ?? "Toda la ciudad"}
          {community.place && ` · ${community.place}`}
        </li>
        <li>
          <CalendarDays aria-hidden="true" />
          {community.eventLabel
            ? `Será el ${community.eventLabel}`
            : `Publicado el ${item.dateLabel}`}
        </li>
        {!item.point && (
          <li>
            <MapPinOff aria-hidden="true" />
            {locationNote(item)}
          </li>
        )}
      </ul>
    </article>
  );
}

function TeamResponse({ text }: { text: string }) {
  return (
    <div className="nc-team-response">
      <MessageSquareReply aria-hidden="true" />
      <p>
        <strong>Respuesta del equipo</strong>
        {text}
      </p>
    </div>
  );
}

const publicPath = Object.keys(publicStatuses) as (keyof typeof publicStatuses)[];

/** En la ficha: en qué paso está, qué respondió el equipo y si falta la ubicación. */
export function CommunityStatus({ item }: { item: CommunityItem }) {
  const { status, response } = item.community;
  return (
    <>
      {/* Un aviso anuncia una actividad: no pasa por atención ni resolución. */}
      {item.community.kind !== "notice" && (
        <StatusPath
          steps={publicPath.map((step) => publicStatuses[step].name)}
          current={publicPath.indexOf(status)}
        />
      )}
      {response ? (
        <TeamResponse text={response} />
      ) : (
        <p>El equipo todavía no ha añadido una respuesta. Última actualización: {item.updated}.</p>
      )}
      {!item.point && (
        <p className="nc-map-unplaced">
          <MapPinOff aria-hidden="true" />
          {locationNote(item)}
        </p>
      )}
    </>
  );
}

export function StatusPath({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="nc-status-path">
      {steps.map((step, index) => (
        <li
          key={step}
          className={index < current ? "is-done" : index === current ? "is-current" : ""}
          aria-current={index === current ? "step" : undefined}
        >
          {step}
          {index < current && <span className="sr-only"> (hecho)</span>}
        </li>
      ))}
    </ol>
  );
}
