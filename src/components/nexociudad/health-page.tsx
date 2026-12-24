import { useId, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Clock,
  ExternalLink,
  Flag,
  HeartPulse,
  List,
  Map as MapIcon,
  MapPin,
  Megaphone,
  Phone,
  Search,
  Stethoscope,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDay } from "@/lib/calendar";
import { facilityNames, itemKey, type CityItem, type LoadedContent } from "@/lib/city-content";
import {
  ASK_INSTITUTION,
  emergencyPhones,
  facilitiesQuery,
  facilityDistricts,
  filterFacilities,
  filterGuides,
  filterHealth,
  filterNational,
  guidancePhones,
  HEALTH,
  HEALTH_CHECKED_ON,
  healthGuides,
  healthThemes,
  isHealthTheme,
  itemThemes,
  nationalCampaigns,
  type HealthFilters,
  type HealthGuide,
  type HealthPhone,
  type HealthTheme,
  type LoadedFacilities,
  type NationalCampaign,
} from "@/lib/health";
import { healthPhotos, photoAuthors, themePhotos, type HealthPhotoId } from "@/lib/health-photos";
import { hoursText } from "./health-detail";
import { MapView } from "./map-view";
import {
  ContentStatus,
  EmptyState,
  ItemLink,
  PageTitle,
  SectionHeading,
  useCatalogs,
  useCityContent,
} from "./shared";

const PAGE = 8;

export function HealthPage({
  initial,
  initialFacilities,
  filters,
  onChange,
}: {
  initial?: LoadedContent;
  initialFacilities?: LoadedFacilities;
  filters: HealthFilters;
  onChange: (filters: HealthFilters) => void;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  // Momento de la visita: basta para no enseñar lo que ya venció.
  const [now] = useState(() => Date.now());
  const content = useCityContent(initial);
  const facilities = useQuery({
    ...facilitiesQuery,
    ...(initialFacilities
      ? { initialData: initialFacilities.items, initialDataUpdatedAt: initialFacilities.loadedAt }
      : {}),
  });
  const catalogs = useCatalogs();
  const items = content.data ?? [];
  const centers = useMemo(() => facilities.data ?? [], [facilities.data]);
  const provinces = useMemo(() => {
    const known = facilityDistricts(centers);
    return known.length ? known : [{ name: "Huánuco", districts: catalogs.districts }];
  }, [centers, catalogs.districts]);
  const theme = isHealthTheme(filters.tema) ? filters.tema : undefined;
  const district = provinces
    .flatMap(({ districts }) => districts)
    .find(({ slug }) => slug === filters.distrito);
  const search = { theme, district: district?.slug, districtName: district?.name, query };
  const found = filterHealth(items, search, now);
  const guides = filterGuides(search);
  const national = filterNational(search);
  // Un centro no tiene tema, salvo los de salud mental.
  const shown =
    theme && theme !== "salud-mental"
      ? []
      : filterFacilities(centers, { ...search, kind: theme ?? (kind || undefined) });
  const filtering = Boolean(theme || district || query.trim());
  const campaigns = found.campaigns.length + national.length;
  const orientation = guides.length + found.advice.length;
  const photos: HealthPhotoId[] = [
    ...found.campaigns.flatMap((item) => (item.agenda?.image ? [] : (themePhoto(item) ?? []))),
    ...national.map(({ photo }) => photo),
    ...guides.map(({ id: guide }) => guide),
  ];
  const total =
    shown.length +
    campaigns +
    orientation +
    found.notices.length +
    found.contacts.length +
    found.community.length;
  const used = new Set([
    ...healthGuides.flatMap(({ themes }) => themes),
    ...nationalCampaigns.flatMap(({ themes }) => themes),
    ...items.filter(({ category }) => category === HEALTH).flatMap(itemThemes),
  ]);
  const themes = (Object.keys(healthThemes) as HealthTheme[]).filter((name) => used.has(name));

  return (
    <div className="nc-page nc-content-page nc-security-page nc-health-page">
      <PageTitle
        eyebrow="COMUNIDAD · HUÁNUCO"
        title="Salud y bienestar"
        description="Campañas, prevención y centros de salud de la región, con su fuente a la vista."
      />
      <HealthPhones />
      <nav className="nc-health-jump" hidden={filtering} aria-label="En esta página">
        <a href="#campanas">
          <Megaphone aria-hidden="true" />
          Campañas
        </a>
        <a href="#orientacion">
          <HeartPulse aria-hidden="true" />
          Prevención
        </a>
        <a href="#centros">
          <Stethoscope aria-hidden="true" />
          Centros de salud
        </a>
      </nav>

      <div className="nc-list-tools nc-security-tools">
        <label className="nc-list-search">
          <Search aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Busca un centro, una campaña o un tema…"
            aria-label="Buscar en salud"
          />
        </label>
        <span className="nc-select-wrap">
          <label htmlFor={`${id}-distrito`} className="sr-only">
            Distrito
          </label>
          <select
            id={`${id}-distrito`}
            value={district?.slug ?? ""}
            onChange={(event) =>
              onChange({ ...filters, distrito: event.target.value || undefined })
            }
          >
            <option value="">Todos los distritos</option>
            {provinces.map(({ name, districts }) => (
              <optgroup key={name} label={name}>
                {districts.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <ChevronDown aria-hidden="true" />
        </span>
        <div className="nc-filter-chips" role="group" aria-label="Filtrar por categoría">
          {[undefined, ...themes].map((name) => (
            <Button
              key={name ?? "todo"}
              type="button"
              size="sm"
              variant={theme === name ? "default" : "outline"}
              aria-pressed={theme === name}
              onClick={() => onChange({ ...filters, tema: name })}
            >
              {name ? healthThemes[name] : "Todo"}
            </Button>
          ))}
        </div>
      </div>
      <p className="nc-results-count" role="status">
        {filtering && `${total} ${total === 1 ? "resultado" : "resultados"}`}
        {filtering && (
          <Button
            type="button"
            variant="link"
            onClick={() => {
              setQuery("");
              setKind("");
              onChange({});
            }}
          >
            Quitar filtros
          </Button>
        )}
      </p>
      <ContentStatus content={content} />
      {filtering && total === 0 && content.data && facilities.data && (
        <EmptyState
          heading="h2"
          title="No encontramos nada con estos filtros"
          description="Prueba con otra palabra, otra categoría o todos los distritos."
        />
      )}

      {found.notices.length > 0 && (
        <section>
          <SectionHeading title="Comunicados" />
          <HealthCards items={found.notices} />
        </section>
      )}

      {(campaigns > 0 || !filtering) && (
        <section id="campanas">
          <SectionHeading title="Campañas" />
          {found.campaigns.length > 0 ? (
            <HealthCards items={found.campaigns} />
          ) : (
            content.data && (
              <p className="nc-security-quiet">
                <Megaphone aria-hidden="true" />
                {filtering
                  ? "No hay una campaña con fecha en Huánuco para estos filtros."
                  : "Ahora no hay campañas con fecha confirmada en Huánuco."}
              </p>
            )
          )}
          {national.length > 0 && (
            <>
              <h3 className="nc-health-subtitle">Todo el año, en el Perú</h3>
              <ul className="nc-health-grid">
                {national.map((item) => (
                  <li key={item.url}>
                    <NationalCard item={item} />
                  </li>
                ))}
              </ul>
              <p className="nc-security-note">
                Para saber fecha y lugar en Huánuco, consulta en tu centro de salud. Páginas del
                Minsa comprobadas el {formatDay(HEALTH_CHECKED_ON)}.
              </p>
            </>
          )}
        </section>
      )}

      {orientation > 0 && (
        <section id="orientacion">
          <SectionHeading title="Prevención y orientación" />
          <ul className="nc-health-grid nc-health-guides">
            {guides.map((guide) => (
              <li key={guide.id}>
                <Guide guide={guide} />
              </li>
            ))}
          </ul>
          <HealthCards items={found.advice} />
          <p className="nc-security-note">
            Redacción de NexoCiudad a partir de la fuente enlazada. No reemplaza una consulta
            profesional. Revisado el {formatDay(HEALTH_CHECKED_ON)}.
          </p>
        </section>
      )}

      {(!theme || theme === "salud-mental") && (
        <section id="centros">
          <SectionHeading title="Centros de salud" />
          <ContentStatus content={facilities} />
          {facilities.data && (
            <Directory
              items={shown}
              empty={centers.length === 0}
              kind={theme ?? kind}
              kinds={Object.keys(facilityNames).filter((name) =>
                centers.some(({ facility }) => facility?.type === name),
              )}
              onKind={theme ? undefined : setKind}
              zoomed={Boolean(district || query.trim())}
            />
          )}
        </section>
      )}

      {found.contacts.length > 0 && (
        <section>
          <SectionHeading title="Contactos institucionales" />
          <ul className="nc-security-contacts">
            {found.contacts.map((item) => (
              <li key={item.ref}>
                <Contact item={item} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {found.community.length > 0 && (
        <section>
          <SectionHeading title="Avisos de la comunidad" />
          <HealthCards items={found.community} />
        </section>
      )}

      {photos.length > 0 && (
        <p className="nc-security-note">
          Fotos de referencia, no tomadas en Huánuco: {photoAuthors(photos)}, en Unsplash.
        </p>
      )}

      <section className="nc-security-report" aria-labelledby={`${id}-error`}>
        <Flag aria-hidden="true" />
        <div>
          <h2 id={`${id}-error`}>¿Algo está mal o ya cerró?</h2>
          <p>
            Avísanos de un dato incorrecto, un enlace roto, una campaña vencida o un centro cerrado.
            No escribas síntomas ni datos médicos.
          </p>
        </div>
        <Button asChild>
          <Link to="/reportar" search={{ tipo: "correccion", contenido: "/categoria/salud" }}>
            Reportar un error
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </section>
    </div>
  );
}

/** Solo las campañas llevan foto de referencia; un comunicado sin foto va sin foto. */
const themePhoto = ({ campaign }: CityItem): HealthPhotoId | undefined =>
  campaign ? (themePhotos[campaign.theme ?? ""] ?? "cita-essalud") : undefined;

/** Acompaña a un título que ya lo dice todo: para un lector de pantalla es decorativa. */
function Photo({ id, src }: { id?: HealthPhotoId; src?: string }) {
  return (
    <img
      className="nc-health-photo"
      src={id ? healthPhotos[id].src : src}
      alt=""
      width={960}
      height={600}
      loading="lazy"
      decoding="async"
    />
  );
}

function PhoneLink({ item }: { item: HealthPhone }) {
  return (
    <a
      href={item.href}
      className="nc-security-call"
      aria-label={`Llamar al ${item.number}, ${item.name}. ${item.use}`}
    >
      <strong>{item.number}</strong>
      <span>
        <b>{item.name}</b>
        {item.use}
      </span>
      <Phone aria-hidden="true" />
    </a>
  );
}

function HealthPhones() {
  return (
    <section className="nc-security-emergency nc-health-phones" aria-labelledby="nc-emergencias">
      <h2 id="nc-emergencias">Teléfonos de emergencia</h2>
      <p>
        Ante una emergencia, llama directamente al servicio correspondiente. NexoCiudad no atiende
        emergencias médicas.
      </p>
      <ul>
        {emergencyPhones.map((item) => (
          <li key={item.number}>
            <PhoneLink item={item} />
          </li>
        ))}
      </ul>
      <h3>Orientación y citas</h3>
      <ul>
        {guidancePhones.map((item) => (
          <li key={item.number}>
            <PhoneLink item={item} />
          </li>
        ))}
      </ul>
      <details>
        <summary>
          Cobertura, horario y fuente de cada número
          <ChevronDown aria-hidden="true" />
        </summary>
        <dl>
          {[...emergencyPhones, ...guidancePhones].map((item) => (
            <div key={item.number}>
              <dt>
                {item.number} · {item.name}
              </dt>
              <dd>
                {item.detail}{" "}
                <a href={item.sourceUrl} target="_blank" rel="noreferrer">
                  Fuente: {item.sourceName}
                  <span className="sr-only"> (en otra pestaña)</span>
                </a>
              </dd>
            </div>
          ))}
        </dl>
      </details>
      <p className="nc-security-checked">
        Números comprobados en fuentes oficiales el {formatDay(HEALTH_CHECKED_ON)}.
      </p>
    </section>
  );
}

function Guide({ guide }: { guide: HealthGuide }) {
  return (
    <details className="nc-security-guide nc-health-guide">
      <summary>
        <Photo id={guide.id} />
        <span>
          <small>{guide.themes.map((theme) => healthThemes[theme]).join(" · ")}</small>
          <strong>{guide.title}</strong>
          <span>{guide.summary}</span>
        </span>
        <ChevronDown aria-hidden="true" />
      </summary>
      <ul>
        {guide.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ul>
      {guide.seekCare && (
        <p className="nc-health-care">
          <strong>Busca atención</strong>
          {guide.seekCare}
        </p>
      )}
      <a href={guide.sourceUrl} target="_blank" rel="noreferrer">
        Fuente: {guide.sourceName}
        {guide.sourceDate && `, ${formatDay(guide.sourceDate)}`}
        <ExternalLink aria-hidden="true" />
        <span className="sr-only"> (en otra pestaña)</span>
      </a>
    </details>
  );
}

function NationalCard({ item }: { item: NationalCampaign }) {
  return (
    <article className="nc-community-card nc-security-card nc-health-card">
      <Photo id={item.photo} />
      <p className="nc-job-kicker">Ministerio de Salud</p>
      <h3>
        <a href={item.url} target="_blank" rel="noreferrer">
          {item.title}
          <span className="sr-only"> (en otra pestaña)</span>
        </a>
      </h3>
      <p>{item.summary}</p>
      <p className="nc-health-audience">
        <Users aria-hidden="true" />
        {item.audience}
      </p>
    </article>
  );
}

function HealthCards({ items }: { items: CityItem[] }) {
  if (!items.length) return null;
  return (
    <ul className="nc-health-grid">
      {items.map((item) => (
        <li key={itemKey(item)}>
          <HealthCard item={item} />
        </li>
      ))}
    </ul>
  );
}

function HealthCard({ item }: { item: CityItem }) {
  const { campaign, agenda, days } = item;
  const own = agenda?.image?.url ?? item.news?.image?.url;
  const reference = themePhoto(item);
  return (
    <article className="nc-community-card nc-security-card nc-health-card">
      {own ? <Photo src={own} /> : reference && <Photo id={reference} />}
      <p className="nc-job-kicker">
        {campaign && isHealthTheme(campaign.theme) ? healthThemes[campaign.theme] : item.kind}
        {agenda?.cancelled && " · Cancelada"}
      </p>
      <h3>
        <ItemLink item={item} className="">
          {item.title}
        </ItemLink>
      </h3>
      <p>{item.summary}</p>
      <ul className="nc-job-facts">
        <li>
          <CalendarDays aria-hidden="true" />
          {days && days.last !== days.first
            ? `Del ${formatDay(days.first)} al ${formatDay(days.last)}`
            : item.dateLabel}
        </li>
        {campaign && (
          <li>
            <Clock aria-hidden="true" />
            {campaign.schedule ?? `Horario: ${ASK_INSTITUTION.toLowerCase()}`}
          </li>
        )}
        <li>
          <MapPin aria-hidden="true" />
          {[agenda?.venue, item.district ?? "Toda la región"].filter(Boolean).join(", ")}
        </li>
        <li>
          {agenda?.organizer ?? `Fuente: ${item.source.name}`}
          {agenda?.verifiedOn && ` · Comprobado el ${formatDay(agenda.verifiedOn)}`}
        </li>
      </ul>
    </article>
  );
}

function Directory({
  items,
  empty,
  kind,
  kinds,
  onKind,
  zoomed,
}: {
  items: CityItem[];
  /** Todavía no hay ninguno publicado. */
  empty: boolean;
  kind: string;
  kinds: string[];
  onKind: ((kind: string) => void) | undefined;
  /** Con un distrito o una búsqueda, el mapa se acerca al primer resultado. */
  zoomed: boolean;
}) {
  const id = useId();
  const [limit, setLimit] = useState(PAGE);
  const [asMap, setAsMap] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const points = useMemo(
    () =>
      items.flatMap((item) =>
        item.point
          ? [{ key: itemKey(item), kind: "health" as const, title: item.title, point: item.point }]
          : [],
      ),
    [items],
  );
  const chosen = items.find((item) => itemKey(item) === selected);
  if (empty)
    return (
      <p className="nc-security-quiet">
        <Stethoscope aria-hidden="true" />
        Estamos revisando el directorio. Mientras tanto, la Línea 113 te orienta gratis.
      </p>
    );
  return (
    <>
      <div className="nc-health-tools">
        {onKind && (
          <span className="nc-select-wrap">
            <label htmlFor={id} className="sr-only">
              Tipo de establecimiento
            </label>
            <select id={id} value={kind} onChange={(event) => onKind(event.target.value)}>
              <option value="">Todos los tipos</option>
              {kinds.map((name) => (
                <option key={name} value={name}>
                  {facilityNames[name]}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </span>
        )}
        <p role="status">
          {items.length} {items.length === 1 ? "centro" : "centros"}
        </p>
        <Button
          type="button"
          variant="outline"
          aria-pressed={asMap}
          disabled={!points.length}
          onClick={() => setAsMap(!asMap)}
        >
          {asMap ? <List aria-hidden="true" /> : <MapIcon aria-hidden="true" />}
          {asMap ? "Ocultar el mapa" : "Ver en el mapa"}
        </Button>
      </div>
      {asMap && points.length > 0 && (
        <>
          <div className="nc-tour-map nc-health-map">
            <MapView
              points={points}
              selected={selected}
              focus={zoomed && points[0] ? { point: points[0].point, zoom: 13 } : null}
              onSelect={setSelected}
            />
          </div>
          <div aria-live="polite">
            {chosen ? (
              <Facility item={chosen} />
            ) : (
              <p className="nc-security-note">
                Elige un punto para ver el centro.
                {points.length < items.length &&
                  ` ${items.length - points.length} no tienen un punto fiable y salen solo en la lista.`}
              </p>
            )}
          </div>
        </>
      )}
      {items.length === 0 ? (
        <p className="nc-security-quiet">
          <Stethoscope aria-hidden="true" />
          Ningún centro coincide con estos filtros.
        </p>
      ) : (
        <ul className="nc-security-contacts">
          {items.slice(0, limit).map((item) => (
            <li key={item.ref}>
              <Facility item={item} />
            </li>
          ))}
        </ul>
      )}
      {items.length > limit && (
        <Button type="button" variant="outline" onClick={() => setLimit(limit + PAGE * 2)}>
          Ver más centros
        </Button>
      )}
      <p className="nc-security-note">
        Datos de DIRESA Huánuco y del registro nacional de SUSALUD. El horario y los servicios
        pueden cambiar: confírmalos antes de ir.
      </p>
    </>
  );
}

function Facility({ item }: { item: CityItem }) {
  const facility = item.facility;
  if (!facility) return null;
  return (
    <article className="nc-security-contact nc-health-facility">
      {facility.image && <Photo src={facility.image.url} />}
      <h3>
        <ItemLink item={item} className="">
          {item.title}
        </ItemLink>
      </h3>
      <p>
        {[item.kind, facility.category && `categoría ${facility.category}`, facility.operator]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <p>
        {[facility.address, item.district, facility.province && `prov. ${facility.province}`]
          .filter(Boolean)
          .join(", ")}
      </p>
      <p>
        {facility.hours
          ? `Horario: ${hoursText(facility.hours)}`
          : `Horario: ${ASK_INSTITUTION.toLowerCase()}`}
      </p>
      {facility.phone && (
        <Button asChild variant="outline">
          <a href={facility.phoneHref} aria-label={`Llamar a ${item.title}: ${facility.phone}`}>
            <Phone aria-hidden="true" />
            {facility.phone}
          </a>
        </Button>
      )}
      <Source item={item} verifiedOn={facility.verifiedOn} />
    </article>
  );
}

function Source({ item, verifiedOn }: { item: CityItem; verifiedOn: string | null | undefined }) {
  return (
    <small>
      {item.source.url ? (
        <a href={item.source.url} target="_blank" rel="noreferrer">
          Fuente: {item.source.name}
          <span className="sr-only"> (en otra pestaña)</span>
        </a>
      ) : (
        `Fuente: ${item.source.name}`
      )}
      {verifiedOn && ` · Comprobado el ${formatDay(verifiedOn)}`}
    </small>
  );
}

function Contact({ item }: { item: CityItem }) {
  const service = item.service;
  return (
    <article className="nc-security-contact">
      <h3>
        <ItemLink item={item} className="">
          {item.title}
        </ItemLink>
      </h3>
      <p>{item.summary}</p>
      <p>{service?.schedule ?? `Horario: ${ASK_INSTITUTION.toLowerCase()}`}</p>
      {service?.phone && (
        <Button asChild variant="outline">
          <a href={service.phoneHref} aria-label={`Llamar a ${item.title}: ${service.phone}`}>
            <Phone aria-hidden="true" />
            {service.phone}
          </a>
        </Button>
      )}
      <Source item={item} verifiedOn={service?.verifiedOn} />
    </article>
  );
}
