import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Banknote,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  ChevronDown,
  ExternalLink,
  Info,
  MapPin,
  Search,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDay, formatShortMonth, toLimaDay } from "@/lib/calendar";
import { filterByCategory, type LoadedContent } from "@/lib/city-content";
import {
  closingPhrase,
  filterJobs,
  jobDistricts,
  jobKinds,
  jobModalities,
  jobPlace,
  jobSectors,
  jobsQuery,
  jobTabs,
  jobValidity,
  NOT_STATED,
  type Job,
  type JobFilters,
  type JobTab,
  type LoadedJobs,
} from "@/lib/jobs";

import {
  ContentStatus,
  EmptyState,
  PageTitle,
  PostCard,
  SectionHeading,
  useCityContent,
} from "./shared";

const external = { target: "_blank", rel: "noopener noreferrer" } as const;

/** Portada de empleos: la fecha de cierre manda en cada tarjeta y en el orden. */
export function JobsPage({
  initial,
  initialContent,
  filters,
  onChange,
}: {
  initial?: LoadedJobs;
  initialContent?: LoadedContent;
  filters: JobFilters;
  onChange: (filters: JobFilters) => void;
}) {
  const [query, setQuery] = useState("");
  const jobs = useQuery({
    ...jobsQuery,
    ...(initial ? { initialData: initial.items, initialDataUpdatedAt: initial.loadedAt } : {}),
  });
  const content = useCityContent(initialContent);
  const open = filterJobs(jobs.data ?? [], {});
  const results = filterJobs(open, filters, query);
  const tab = filters.tipo ?? "todas";
  const filtering =
    query.trim() !== "" || Object.values(filters).some((value) => value !== undefined);
  const news = filterByCategory(content.data ?? [], "empleos");
  const lastCheck = open
    .map((job) => job.verified_on ?? "")
    .sort()
    .at(-1);
  return (
    <div className="nc-page nc-content-page nc-jobs-page">
      <PageTitle
        title="Empleos y oportunidades"
        description="Convocatorias, prácticas y nuevas oportunidades para Huánuco."
      />
      <p className="nc-tour-notice">
        <Info aria-hidden="true" />
        <span>
          NexoCiudad informa, no contrata: no recibimos postulaciones ni currículums. Postula
          siempre en la fuente original y no pagues por conseguir un puesto.
        </span>
      </p>
      <ContentStatus content={jobs} />
      {open.length > 0 && (
        <>
          <div className="nc-list-tools nc-tourism-tools">
            <label className="nc-list-search">
              <Search aria-hidden="true" />
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Puesto o institución..."
                aria-label="Buscar por puesto o institución"
              />
            </label>
            <Picker
              label="Distrito"
              all="Todos los distritos"
              value={filters.distrito}
              options={jobDistricts(open)}
              onChange={(distrito) => onChange({ ...filters, distrito })}
            />
            <Picker
              label="Sector"
              all="Todos los sectores"
              value={filters.sector}
              options={toOptions(jobSectors)}
              onChange={(sector) =>
                onChange({ ...filters, sector: sector as JobFilters["sector"] })
              }
            />
            <Picker
              label="Modalidad"
              all="Todas las modalidades"
              value={filters.modalidad}
              options={toOptions(jobModalities)}
              onChange={(modalidad) =>
                onChange({ ...filters, modalidad: modalidad as JobFilters["modalidad"] })
              }
            />
          </div>
          <div className="nc-filter-chips" role="group" aria-label="Tipo de oportunidad">
            {(Object.entries(jobTabs) as [JobTab, string][]).map(([value, label]) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant={tab === value ? "default" : "outline"}
                aria-pressed={tab === value}
                onClick={() =>
                  onChange({ ...filters, tipo: value === "todas" ? undefined : value })
                }
              >
                {label}
              </Button>
            ))}
          </div>
          <p className="nc-results-count" role="status">
            {results.length} {results.length === 1 ? "oportunidad" : "oportunidades"}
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
          {results.length > 0 ? (
            <ul className="nc-job-list">
              {results.map((job) => (
                <li key={job.slug}>
                  <JobCard job={job} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              heading="h2"
              title="No hay oportunidades con estos filtros"
              description="Prueba con otro distrito, otro tipo u otra palabra."
            />
          )}
          {lastCheck && (
            <p className="nc-tour-small">
              Última comprobación en las fuentes: {formatDay(lastCheck)}. Las bases y los plazos
              pueden cambiar: confírmalos en la fuente.
            </p>
          )}
        </>
      )}
      {jobs.data && open.length === 0 && (
        <EmptyState
          heading="h2"
          title="Todavía no hay oportunidades vigentes"
          description="Publicamos solo convocatorias comprobadas en su fuente. Aparecerán aquí en cuanto estén revisadas."
          icon={<BriefcaseBusiness />}
        />
      )}
      {news.length > 0 && (
        <section>
          <SectionHeading title="Más sobre empleo" />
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

function JobCard({ job }: { job: Job }) {
  return (
    <article className="nc-job-card">
      <ClosingDate job={job} />
      <div className="nc-job-body">
        <p className="nc-job-kicker">
          {jobKinds[job.kind]} · {jobSectors[job.sector]}
          <SoonTag job={job} />
        </p>
        <h2>
          <Link to="/empleo/$slug" params={{ slug: job.slug }}>
            {job.title}
          </Link>
        </h2>
        <ul className="nc-job-facts">
          <li>
            <Building2 aria-hidden="true" />
            {job.employer}
          </li>
          <li>
            <MapPin aria-hidden="true" />
            <span className="sr-only">Lugar: </span>
            {jobPlace(job)}
            {job.modality && ` · ${jobModalities[job.modality]}`}
          </li>
          <li>
            <Banknote aria-hidden="true" />
            <span className="sr-only">Remuneración: </span>
            {job.salary ?? NOT_STATED}
          </li>
        </ul>
        <p className="nc-job-source">Fuente: {job.source?.name ?? job.employer}</p>
        <div className="nc-job-actions">
          <Button asChild variant="outline">
            <Link to="/empleo/$slug" params={{ slug: job.slug }}>
              Ver convocatoria
              <span className="sr-only">: {job.title}</span>
            </Link>
          </Button>
          <ApplyLink job={job} />
        </div>
      </div>
    </article>
  );
}

/** Lleva a la fuente. Aquí no hay formulario ni se guarda nada de quien postula. */
export function ApplyLink({ job }: { job: Job }) {
  return (
    <Button asChild>
      <a href={job.application_url} {...external}>
        Postular en fuente oficial
        <ExternalLink aria-hidden="true" />
        <span className="sr-only"> (se abre en otra pestaña)</span>
      </a>
    </Button>
  );
}

export function SoonTag({ job }: { job: Job }) {
  if (jobValidity(job) !== "closing_soon") return null;
  return (
    <span className="nc-tag is-attention">
      <CalendarClock aria-hidden="true" />
      Vence pronto
    </span>
  );
}

function ClosingDate({ job }: { job: Job }) {
  if (!job.closes_at) {
    return (
      <p className="nc-job-date is-unknown">
        <CalendarClock aria-hidden="true" />
        <strong>Cierre</strong>
        <small>{NOT_STATED}</small>
      </p>
    );
  }
  const day = toLimaDay(job.closes_at);
  return (
    <p className={`nc-job-date${jobValidity(job) === "closing_soon" ? " is-soon" : ""}`}>
      <small>Cierra</small>
      <time dateTime={job.closes_at}>
        <strong>{Number(day.slice(8))}</strong> <span>{formatShortMonth(day)}</span>
      </time>
      <small>
        {closingPhrase(job.closes_at)}
        {job.closes_time && `, ${job.closes_time.slice(0, 5)}`}
      </small>
    </p>
  );
}

const toOptions = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

function Picker({
  label,
  all,
  value,
  options,
  onChange,
}: {
  label: string;
  all: string;
  value: string | undefined;
  options: { value: string; label: string }[];
  onChange: (value: string | undefined) => void;
}) {
  const id = useId();
  return (
    <span className="nc-select-wrap">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value || undefined)}
      >
        <option value="">{all}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
        {/* Un filtro de la dirección que ya no tiene resultados no debe quedar oculto. */}
        {value && !options.some((option) => option.value === value) && (
          <option value={value}>{value.replace(/-/g, " ")}</option>
        )}
      </select>
      <ChevronDown aria-hidden="true" />
    </span>
  );
}
