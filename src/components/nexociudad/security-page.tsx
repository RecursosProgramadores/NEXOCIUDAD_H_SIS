import { useId, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  ChevronDown,
  ExternalLink,
  FileText,
  Info,
  Lock,
  MapPin,
  Megaphone,
  Phone,
  Search,
  ShieldCheck,
  Siren,
  Users,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDay } from "@/lib/calendar";
import type { CityItem, LoadedContent } from "@/lib/city-content";
import {
  emergencyNumbers,
  type EmergencyNumber,
  filterGuides,
  filterSecurity,
  GUIDES_REVIEWED_ON,
  isTheme,
  itemThemes,
  levelNames,
  NUMBERS_CHECKED_ON,
  SECURITY,
  securityGuides,
  securityLevel,
  securityThemes,
  type SecurityFilters,
  type SecurityGuide,
  type SecurityLevel,
  type SecurityTheme,
} from "@/lib/security";
import {
  ContentStatus,
  EmptyState,
  ItemLink,
  PageTitle,
  SectionHeading,
  useCatalogs,
  useCityContent,
} from "./shared";

const levelIcons: Record<SecurityLevel, LucideIcon> = {
  advice: ShieldCheck,
  statement: FileText,
  alert: Siren,
  citizen: Users,
  news: Info,
};

export function SecurityPage({
  initial,
  filters,
  onChange,
}: {
  initial?: LoadedContent;
  filters: SecurityFilters;
  onChange: (filters: SecurityFilters) => void;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const content = useCityContent(initial);
  const { districts } = useCatalogs();
  const theme = isTheme(filters.tema) ? filters.tema : undefined;
  const district = districts.find(({ slug }) => slug === filters.distrito)?.name;
  const items = content.data ?? [];
  const found = filterSecurity(items, { theme, district, query });
  const guides = filterGuides(theme, query);
  const filtering = theme !== undefined || district !== undefined || query.trim() !== "";
  const total =
    guides.length + Object.values(found).reduce((count, list) => count + list.length, 0);
  // Solo temas que llevan a algo.
  const used = new Set([
    ...securityGuides.flatMap(({ themes }) => themes),
    ...items.filter(({ category }) => category === SECURITY).flatMap(itemThemes),
  ]);
  const themes = (Object.keys(securityThemes) as SecurityTheme[]).filter((name) => used.has(name));

  return (
    <div className="nc-page nc-content-page nc-security-page">
      <PageTitle
        eyebrow="CIUDAD · HUÁNUCO"
        title="Seguridad ciudadana"
        description="Prevención y orientación para una comunidad más segura."
      />
      <EmergencyPanel />

      <div className="nc-list-tools nc-security-tools">
        <label className="nc-list-search">
          <Search aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar en seguridad…"
            aria-label="Buscar en seguridad"
          />
        </label>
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
              {name ? securityThemes[name] : "Todo"}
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
              onChange({});
            }}
          >
            Quitar filtros
          </Button>
        )}
      </p>
      <ContentStatus content={content} />

      {filtering && content.data && total === 0 && (
        <EmptyState
          heading="h2"
          title="No encontramos nada con estos filtros"
          description="Prueba con otra palabra, otra categoría o todos los distritos."
        />
      )}

      {found.notices.length > 0 ? (
        <section>
          <SectionHeading title="Comunicados y alertas" />
          <SecurityList items={found.notices} />
        </section>
      ) : (
        content.data &&
        !filtering && (
          <p className="nc-security-quiet">
            <Megaphone aria-hidden="true" />
            No hay alertas ni comunicados oficiales publicados en este momento.
          </p>
        )
      )}

      {found.campaigns.length > 0 && (
        <section>
          <SectionHeading title="Campañas vigentes" />
          <SecurityList items={found.campaigns} />
        </section>
      )}

      {guides.length + found.advice.length > 0 && (
        <section>
          <SectionHeading title="Consejos de prevención" />
          <ul className="nc-security-guides">
            {guides.map((guide) => (
              <li key={guide.id}>
                <Guide guide={guide} />
              </li>
            ))}
          </ul>
          <SecurityList items={found.advice} />
          <p className="nc-security-note">
            Redacción de NexoCiudad a partir de la fuente enlazada en cada consejo. Revisado el{" "}
            {formatDay(GUIDES_REVIEWED_ON)}.
          </p>
        </section>
      )}

      {found.contacts.length > 0 ? (
        <section>
          <SectionHeading title="Directorio de ayuda" />
          <ul className="nc-security-contacts">
            {found.contacts.map((item) => (
              <li key={item.ref}>
                <Contact item={item} />
              </li>
            ))}
          </ul>
        </section>
      ) : (
        content.data &&
        !filtering && (
          <section>
            <SectionHeading title="Directorio de ayuda" />
            <p className="nc-security-quiet">
              <Building2 aria-hidden="true" />
              Estamos verificando los teléfonos locales. Mientras tanto, usa los números nacionales.
            </p>
          </section>
        )
      )}

      {found.reports.length > 0 && (
        <section>
          <SectionHeading title="Reportes ciudadanos" />
          <SecurityList items={found.reports} />
        </section>
      )}
      {found.others.length > 0 && (
        <section>
          <SectionHeading title="Lugares y actividades" />
          <SecurityList items={found.others} />
        </section>
      )}

      <section className="nc-security-report" aria-labelledby={`${id}-reportar`}>
        <Lock aria-hidden="true" />
        <div>
          <h2 id={`${id}-reportar`}>¿Pasa algo en tu barrio?</h2>
          <p>
            Cuéntanoslo en privado. Una persona del equipo lo revisa y puede derivarlo a una
            autoridad. No publicamos nombres, rostros, placas ni ubicaciones exactas.
          </p>
          <p>NexoCiudad no investiga ni reemplaza una denuncia: para eso acude a una comisaría.</p>
        </div>
        <Button asChild>
          <Link to="/reportar" search={{ tipo: "reporte", tema: SECURITY }}>
            Enviar un reporte privado
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </section>
    </div>
  );
}

export function EmergencyPanel({ numbers = emergencyNumbers }: { numbers?: EmergencyNumber[] }) {
  return (
    <section className="nc-security-emergency" aria-labelledby="nc-emergencias">
      <h2 id="nc-emergencias">¿Es una emergencia? Llama ahora</h2>
      <p>
        NexoCiudad no recibe emergencias ni reemplaza a ninguna autoridad. Aquí nadie responde al
        momento.
      </p>
      <ul>
        {numbers.map((item) => (
          <li key={item.number}>
            <a
              href={`tel:${item.number}`}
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
          </li>
        ))}
      </ul>
      <details>
        <summary>
          Horario, cobertura y fuente de cada número
          <ChevronDown aria-hidden="true" />
        </summary>
        <dl>
          {numbers.map((item) => (
            <div key={item.number}>
              <dt>
                {item.number} · {item.name}
              </dt>
              <dd>
                {item.schedule ?? "La fuente no indica el horario"}. {item.coverage}.{" "}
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
        Números comprobados en fuentes oficiales el {formatDay(NUMBERS_CHECKED_ON)}.
      </p>
    </section>
  );
}

export function Guide({ guide, label }: { guide: SecurityGuide; label?: string }) {
  return (
    <details className="nc-security-guide">
      <summary>
        <span>
          <small>{label ?? guide.themes.map((theme) => securityThemes[theme]).join(" · ")}</small>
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
      <a href={guide.sourceUrl} target="_blank" rel="noreferrer">
        Fuente: {guide.sourceName}
        {guide.sourceDate && `, ${formatDay(guide.sourceDate)}`}
        <ExternalLink aria-hidden="true" />
        <span className="sr-only"> (en otra pestaña)</span>
      </a>
    </details>
  );
}

function SecurityList({ items }: { items: CityItem[] }) {
  if (!items.length) return null;
  return (
    <ul className="nc-community-list">
      {items.map((item) => (
        <li key={`${item.type}-${item.ref}`}>
          <SecurityCard item={item} />
        </li>
      ))}
    </ul>
  );
}

function SecurityCard({ item }: { item: CityItem }) {
  const level = securityLevel(item);
  const Icon = levelIcons[level];
  const isPlain = item.type === "event" || item.type === "place";
  return (
    <article className={`nc-community-card nc-security-card is-${level}`}>
      <p className="nc-job-kicker">
        <Icon aria-hidden="true" />
        {isPlain ? item.kind : levelNames[level]}
      </p>
      <h3>
        <ItemLink item={item} className="">
          {item.title}
        </ItemLink>
      </h3>
      <p>{item.summary}</p>
      <ul className="nc-job-facts">
        <li>
          <MapPin aria-hidden="true" />
          {item.district ?? "Toda la ciudad"}
          {level === "citizen" && " · Zona general"}
        </li>
        <li>
          <CalendarDays aria-hidden="true" />
          {item.dateLabel} · Actualizado: {item.updated}
        </li>
        <li>Fuente: {item.source.name}</li>
      </ul>
    </article>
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
      <p>{service?.coverage ?? item.district ?? "Toda la ciudad"}</p>
      <p>{service?.schedule ?? "La fuente no indica el horario"}</p>
      {service?.phone && (
        <Button asChild variant="outline">
          <a href={service.phoneHref} aria-label={`Llamar a ${item.title}: ${service.phone}`}>
            <Phone aria-hidden="true" />
            {service.phone}
          </a>
        </Button>
      )}
      <small>
        {item.source.url ? (
          <a href={item.source.url} target="_blank" rel="noreferrer">
            Fuente: {item.source.name}
            <span className="sr-only"> (en otra pestaña)</span>
          </a>
        ) : (
          `Fuente: ${item.source.name}`
        )}
        {service?.verifiedOn && ` · Comprobado el ${formatDay(service.verifiedOn)}`}
      </small>
    </article>
  );
}
