import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Banknote,
  BriefcaseBusiness,
  Building2,
  CalendarCheck,
  CalendarClock,
  CalendarX,
  CircleHelp,
  ExternalLink,
  GraduationCap,
  Info,
  MapPin,
  MapPinOff,
  Phone,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useNow } from "@/hooks/use-now";
import { formatDay, formatShortMonth } from "@/lib/calendar";
import { itemKey, sourceLabel, type CityItem, type LoadedContent } from "@/lib/city-content";
import {
  closingRanges,
  EDUCATION_NOTICE,
  educationLevels,
  educationLinks,
  educationModalities,
  educationStatus,
  educationStatuses,
  educationTypes,
  groupOpportunities,
  matchesOpportunity,
  matchesSchool,
  schoolOf,
  splitEducation,
  toSlug,
  type EducationFilters,
  type EducationInfo,
  type EducationStatus,
  type Opportunity,
} from "@/lib/education";
import { closingPhrase } from "@/lib/jobs";
import { DAY, toLimaDay } from "@/lib/lima-time";
import { SchoolMark } from "./map-kind";
import { MapView } from "./map-view";
import { DirectionsButton, PopupCard, Select, useMapCard } from "./procedures-page";
import {
  ContentStatus,
  EmptyState,
  ItemLink,
  PageTitle,
  PostCard,
  SectionHeading,
  useCatalogs,
  useCityContent,
} from "./shared";

const PAGE = 6;
const NOT_STATED = "La fuente no lo indica";
const external = { target: "_blank", rel: "noreferrer" } as const;

const statusIcons: Record<EducationStatus, LucideIcon> = {
  vigente: CalendarCheck,
  proxima: CalendarClock,
  "por-confirmar": CircleHelp,
  cerrada: CalendarX,
};
/** El estado va siempre con icono y palabra, nunca solo con color. */
export function EducationStatusTag({ education, now }: { education: EducationInfo; now: number }) {
  const status = educationStatus(education, now);
  const Icon = statusIcons[status];
  return (
    <span className={`nc-edu-status is-${status}`} suppressHydrationWarning>
      <Icon aria-hidden="true" />
      {educationStatuses[status]}
    </span>
  );
}

/** Lleva a la institución. Aquí no hay formulario ni se guarda nada de quien postula. */
export function OfficialButton({ item }: { item: Opportunity }) {
  return (
    <Button asChild>
      <a href={item.education.officialUrl} {...external}>
        Ir a la fuente oficial
        <ExternalLink aria-hidden="true" />
        <span className="sr-only"> de {item.title} (se abre en otra pestaña)</span>
      </a>
    </Button>
  );
}

const used = (labels: Record<string, string>, values: (string | null)[]) =>
  Object.entries(labels).filter(([key]) => values.includes(key));

export function EducationPage({
  initial,
  filters,
  onChange,
}: {
  initial?: LoadedContent;
  filters: EducationFilters;
  onChange: (filters: EducationFilters) => void;
}) {
  const [query, setQuery] = useState("");
  const content = useCityContent(initial);
  const now = useNow();
  const { districts } = useCatalogs();
  const { opportunities, schools } = useMemo(
    () => splitEducation(content.data ?? []),
    [content.data],
  );
  const zones = new Map(districts.map(({ slug, name }) => [slug, name]));
  for (const { district } of [...opportunities, ...schools])
    if (district) zones.set(toSlug(district), district);
  const info = opportunities.map(({ education }) => education);
  const types = used(
    educationTypes,
    info.map(({ type }) => type),
  );
  const entities = [
    ...new Map(info.map(({ institution }) => [toSlug(institution), institution])),
  ].sort((a, b) => a[1].localeCompare(b[1], "es"));
  // Un valor de la dirección que ya no existe no deja la página vacía.
  const known: EducationFilters = {
    ...filters,
    tema: types.find(([type]) => type === filters.tema)?.[0],
    distrito: filters.distrito && zones.has(filters.distrito) ? filters.distrito : undefined,
    nivel: filters.nivel && filters.nivel in educationLevels ? filters.nivel : undefined,
    entidad: entities.find(([slug]) => slug === filters.entidad)?.[0],
  };
  const set = (change: EducationFilters) => onChange({ ...known, ...change });
  const { distrito, ...own } = known;
  const extra = [known.formato, known.entidad, known.vigencia, known.cierre].filter(Boolean).length;
  const onlyOpportunities = Object.values(own).some(Boolean);
  const filtering = onlyOpportunities || Boolean(distrito) || query.trim() !== "";

  const found = opportunities.filter((item) => matchesOpportunity(item, known, query, now));
  const foundSchools = onlyOpportunities
    ? []
    : schools.filter((item) => matchesSchool(item, known, query));
  const groups = groupOpportunities(found, now);
  const total = found.length + foundSchools.length;
  const news = (content.data ?? [])
    .filter((item) => item.category === "educacion" && item.news)
    .slice(0, 3);
  const lastCheck = info
    .map(({ verifiedOn }) => verifiedOn ?? "")
    .sort()
    .at(-1);

  return (
    <div className="nc-page nc-content-page nc-security-page nc-tramites-page nc-edu-page">
      <PageTitle
        eyebrow="COMUNIDAD · HUÁNUCO"
        title="Educación y capacitación"
        description="Aprendizaje, convocatorias y oportunidades educativas."
      />
      <div className="nc-tramites-hero nc-biz-hero">
        <label className="nc-list-search">
          <Search aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Ej. beca, admisión, curso…"
            aria-label="Buscar una oportunidad o una institución"
          />
        </label>
        <Select
          label="Distrito"
          all="Todos los distritos"
          value={distrito}
          options={[...zones]}
          onChange={(value) => set({ distrito: value })}
        />
        <Select
          label="Nivel educativo"
          all="Cualquier nivel"
          value={known.nivel}
          options={Object.entries(educationLevels).filter(([level]) => level !== "todos")}
          onChange={(nivel) => set({ nivel })}
        />
        <p>
          {EDUCATION_NOTICE} NexoCiudad no recibe postulaciones, documentos, pagos ni contraseñas.
        </p>
      </div>
      <ContentStatus content={content} />

      {opportunities.length > 0 && (
        <>
          {types.length > 1 && (
            <div
              className="nc-filter-chips"
              role="group"
              aria-label="Filtrar por tipo de oportunidad"
            >
              {[["", "Todo"] as [string, string], ...types].map(([type, label]) => (
                <Button
                  key={type}
                  type="button"
                  size="sm"
                  variant={(known.tema ?? "") === type ? "default" : "outline"}
                  aria-pressed={(known.tema ?? "") === type}
                  onClick={() => set({ tema: type || undefined })}
                >
                  {label}
                </Button>
              ))}
            </div>
          )}
          <details className="nc-edu-more" open={extra > 0 || undefined}>
            <summary>
              <SlidersHorizontal aria-hidden="true" />
              Más filtros{extra > 0 && ` (${extra})`}
            </summary>
            <div>
              <Select
                label="Estado"
                all="Cualquier estado"
                value={known.vigencia}
                options={Object.entries(educationStatuses)}
                onChange={(vigencia) => set({ vigencia: vigencia as EducationStatus | undefined })}
              />
              <Select
                label="Fecha de cierre"
                all="Cualquier cierre"
                value={known.cierre}
                options={Object.entries(closingRanges)}
                onChange={(cierre) => set({ cierre: cierre as EducationFilters["cierre"] })}
              />
              <Select
                label="Modalidad"
                all="Cualquier modalidad"
                value={known.formato}
                options={Object.entries(educationModalities)}
                onChange={(formato) => set({ formato: formato as EducationFilters["formato"] })}
              />
              <Select
                label="Institución"
                all="Todas las instituciones"
                value={known.entidad}
                options={entities}
                onChange={(entidad) => set({ entidad })}
              />
            </div>
          </details>
        </>
      )}
      <p className="nc-results-count" role="status">
        {filtering && content.data && `${total} ${total === 1 ? "resultado" : "resultados"}`}
        {filtering && (
          <Button
            type="button"
            variant="link"
            onClick={() => {
              setQuery("");
              onChange({});
            }}
          >
            Quitar filtros
          </Button>
        )}
      </p>
      {content.data && filtering && total === 0 && (
        <EmptyState
          title="No encontramos nada con estos filtros"
          description="Prueba con otra palabra, otro tipo o todos los distritos."
        />
      )}
      {content.data && !filtering && opportunities.length === 0 && (
        <EmptyState
          title="Todavía no hay oportunidades publicadas"
          description="Publicamos cada una después de comprobarla en su fuente oficial. Mientras tanto, mira los sitios oficiales de abajo."
          icon={<GraduationCap />}
        />
      )}

      <Opportunities title="Convocatorias que cierran pronto" items={groups.soon} now={now} />
      <Opportunities title="Becas y oportunidades" items={groups.chances} now={now} />
      <Opportunities title="Cursos y capacitaciones" items={groups.courses} now={now} />
      {groups.closed.length > 0 && (
        <details className="nc-edu-more" open={known.vigencia === "cerrada" || undefined}>
          <summary>
            <CalendarX aria-hidden="true" />
            Cerradas recientemente ({groups.closed.length})
          </summary>
          <OpportunityList items={groups.closed} now={now} />
        </details>
      )}
      {lastCheck && (
        <p className="nc-tour-small">
          Última comprobación en las fuentes: {formatDay(lastCheck)}. Las fechas pueden cambiar.
        </p>
      )}

      {foundSchools.length > 0 && (
        <section>
          <SectionHeading title="Instituciones educativas" />
          <Schools items={foundSchools} key={`${distrito}${query}`} />
        </section>
      )}

      <section>
        <SectionHeading title="Busca en los sitios oficiales" />
        <ul className="nc-edu-links">
          {educationLinks.map(({ name, use, url }) => (
            <li key={url}>
              <a href={url} {...external}>
                <strong>
                  {name}
                  <ExternalLink aria-hidden="true" />
                </strong>
                <span>{use}</span>
                <span className="sr-only"> (se abre en otra pestaña)</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      {news.length > 0 && (
        <section>
          <SectionHeading title="Noticias de educación" />
          <div className="nc-post-list nc-post-list--wide">
            {news.map((item) => (
              <PostCard key={itemKey(item)} item={item} />
            ))}
          </div>
        </section>
      )}
      <section className="nc-security-report">
        <BriefcaseBusiness aria-hidden="true" />
        <div>
          <h2>¿Buscas trabajo en educación?</h2>
          <p>Las plazas para docentes y personal están en Empleos, con su fecha de cierre.</p>
        </div>
        <Button asChild variant="outline">
          <Link to="/categoria/$slug" params={{ slug: "empleos" }}>
            Ver empleos
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </section>
    </div>
  );
}

function Opportunities({
  title,
  items,
  now,
}: {
  title: string;
  items: Opportunity[];
  now: number;
}) {
  if (items.length === 0) return null;
  return (
    <section>
      <SectionHeading title={title} />
      <OpportunityList items={items} now={now} />
    </section>
  );
}

function OpportunityList({ items, now }: { items: Opportunity[]; now: number }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="nc-job-list">
        {(all ? items : items.slice(0, PAGE)).map((item) => (
          <li key={item.ref}>
            <OpportunityCard item={item} now={now} />
          </li>
        ))}
      </ul>
      {!all && items.length > PAGE && (
        <Button type="button" variant="outline" onClick={() => setAll(true)}>
          Ver las {items.length}
        </Button>
      )}
    </>
  );
}

function OpportunityCard({ item, now }: { item: Opportunity; now: number }) {
  const { education } = item;
  return (
    <article className="nc-job-card nc-edu-card">
      <KeyDate education={education} now={now} />
      <div className="nc-job-body">
        <p className="nc-job-kicker">
          {educationTypes[education.type]}
          <EducationStatusTag education={education} now={now} />
        </p>
        <h3>
          <ItemLink item={item} className="">
            {item.title}
          </ItemLink>
        </h3>
        <p className="nc-edu-summary">{item.summary}</p>
        <ul className="nc-job-facts">
          <li>
            <Building2 aria-hidden="true" />
            <span className="sr-only">Institución: </span>
            {education.institution}
          </li>
          <li>
            <Users aria-hidden="true" />
            <span className="sr-only">Nivel: </span>
            {educationLevels[education.level]}
          </li>
          <li>
            <MapPin aria-hidden="true" />
            <span className="sr-only">Lugar: </span>
            {[
              item.district ?? education.venue ?? education.coverage ?? "Región Huánuco",
              education.modality && educationModalities[education.modality],
            ]
              .filter(Boolean)
              .join(" · ")}
          </li>
          {education.cost && (
            <li>
              <Banknote aria-hidden="true" />
              <span className="sr-only">Costo: </span>
              {education.cost}
            </li>
          )}
        </ul>
        <p className="nc-job-source nc-edu-source">
          <ShieldCheck aria-hidden="true" />
          {sourceLabel(item)}: {item.source.name}
          {education.verifiedOn && ` · Verificado el ${formatDay(education.verifiedOn)}`}
        </p>
        <div className="nc-job-actions">
          <Button asChild variant="outline">
            <Link to="/servicio/$slug" params={{ slug: item.ref }}>
              Ver oportunidad
              <span className="sr-only">: {item.title}</span>
            </Link>
          </Button>
          <OfficialButton item={item} />
        </div>
      </div>
    </article>
  );
}

/** La fecha que importa ahora: cuándo abre, cuándo cierra o que la fuente no la da. */
function KeyDate({ education, now }: { education: EducationInfo; now: number }) {
  const status = educationStatus(education, now);
  const moment = status === "proxima" ? education.opensAt : education.closesAt;
  if (!moment)
    return (
      <p className="nc-job-date is-unknown">
        <CalendarClock aria-hidden="true" />
        <strong>Fecha</strong>
        <small>por confirmar</small>
      </p>
    );
  const day = toLimaDay(moment);
  const phrase = status === "vigente" ? closingPhrase(moment, now) : "";
  const soon = status === "vigente" && Date.parse(moment) - now < 7 * DAY;
  return (
    <p
      className={`nc-job-date${soon ? " is-soon" : ""}${status === "cerrada" ? " is-unknown" : ""}`}
    >
      <small>{{ proxima: "Abre", cerrada: "Cerró" }[status as string] ?? "Cierra"}</small>
      <time dateTime={moment}>
        <strong>{Number(day.slice(8))}</strong>{" "}
        <span>
          {formatShortMonth(day)} {day.slice(0, 4)}
        </span>
      </time>
      {phrase && <small suppressHydrationWarning>{phrase}</small>}
    </p>
  );
}

function Schools({ items }: { items: CityItem[] }) {
  const [all, setAll] = useState(false);
  const { selected, setSelected, box, close, show } = useMapCard();
  const points = items.flatMap((item) =>
    item.point
      ? [
          {
            key: itemKey(item),
            kind: "institution" as const,
            title: item.title,
            point: item.point,
            mark: <SchoolMark />,
            label: "Institución educativa",
          },
        ]
      : [],
  );
  const chosen = items.find((item) => itemKey(item) === selected && item.point);
  const chosenInfo = chosen && schoolOf(chosen);
  const only = points.length === 1 ? points[0] : undefined;
  return (
    <>
      <ul className="nc-security-contacts">
        {(all ? items : items.slice(0, PAGE)).map((item) => (
          <li key={item.ref}>
            <SchoolCard item={item} onShow={() => show(itemKey(item))} />
          </li>
        ))}
      </ul>
      {!all && items.length > PAGE && (
        <Button type="button" variant="outline" onClick={() => setAll(true)}>
          Ver las {items.length} instituciones
        </Button>
      )}
      {points.length > 0 && (
        <div className="nc-tramites-map" ref={box}>
          <MapView
            points={points}
            selected={selected}
            focus={only ? { point: only.point, zoom: 16 } : null}
            onSelect={setSelected}
          >
            {chosen && chosenInfo && (
              <PopupCard
                key={selected}
                item={chosen}
                label={
                  <span className="nc-map-kind">
                    <SchoolMark />
                    {chosenInfo.label}
                  </span>
                }
                rows={[
                  ["Dirección", chosenInfo.address],
                  ["Distrito", chosen.district],
                ]}
                missing={NOT_STATED}
                onClose={close}
              />
            )}
          </MapView>
        </div>
      )}
    </>
  );
}

function SchoolCard({ item, onShow }: { item: CityItem; onShow: () => void }) {
  const school = schoolOf(item)!;
  return (
    <article className="nc-security-contact nc-tramite-institution">
      <SchoolMark />
      <h3>
        <ItemLink item={item} className="">
          {item.title}
        </ItemLink>
      </h3>
      <p>
        {school.label} · {[school.address, item.district].filter(Boolean).join(", ")}
      </p>
      {!item.point && (
        <p className="nc-map-unplaced">
          <MapPinOff aria-hidden="true" />
          Ubicación no disponible
        </p>
      )}
      <div className="nc-tramite-actions">
        <SchoolLinks item={item} />
        {item.point && (
          <Button
            type="button"
            variant="ghost"
            aria-label={`Ver en el mapa: ${item.title}`}
            onClick={onShow}
          >
            <MapPin aria-hidden="true" />
            Ver en el mapa
          </Button>
        )}
      </div>
      {school.verifiedOn && <small>Verificado el {formatDay(school.verifiedOn)}</small>}
    </article>
  );
}

export function SchoolLinks({ item }: { item: CityItem }) {
  const school = schoolOf(item)!;
  return (
    <>
      {school.officialUrl && (
        <Button asChild variant="outline">
          <a
            href={school.officialUrl}
            {...external}
            aria-label={`Sitio oficial de ${item.title} (en otra pestaña)`}
          >
            <ExternalLink aria-hidden="true" />
            Sitio oficial
          </a>
        </Button>
      )}
      {school.phone && (
        <Button asChild variant="outline">
          <a href={school.phoneHref} aria-label={`Llamar a ${item.title}: ${school.phone}`}>
            <Phone aria-hidden="true" />
            {school.phone}
          </a>
        </Button>
      )}
      <DirectionsButton item={item} />
    </>
  );
}

export function EducationNotice() {
  return (
    <p className="nc-tour-notice">
      <Info aria-hidden="true" />
      <span>
        {EDUCATION_NOTICE} NexoCiudad solo informa: no recibe postulaciones, documentos, pagos ni
        contraseñas.
      </span>
    </p>
  );
}
