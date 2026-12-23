import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Building2,
  ChevronDown,
  Clock,
  Flag,
  LocateFixed,
  MapPin,
  MapPinOff,
  Navigation,
  Phone,
  Search,
  Stethoscope,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDay } from "@/lib/calendar";
import { institutionNames, itemKey, type CityItem, type LoadedContent } from "@/lib/city-content";
import { districtCenters, type Coordinates } from "@/lib/map-config";
import {
  directionsUrl,
  distanceLabel,
  filterInstitutions,
  filterProcedures,
  LOCATION_PENDING,
  modalityNames,
  nearest,
  NOT_STATED,
  procedureTopics,
  splitDirectory,
  type Institution,
  type Procedure,
  type ProcedureFilters,
} from "@/lib/procedures";
import { InstitutionLabel, InstitutionMark } from "./map-kind";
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

const PAGE = 6;

export function ProceduresPage({
  initial,
  filters,
  onChange,
}: {
  initial?: LoadedContent;
  filters: ProcedureFilters;
  onChange: (filters: ProcedureFilters) => void;
}) {
  const [query, setQuery] = useState("");
  const content = useCityContent(initial);
  const { districts } = useCatalogs();
  const { institutions, procedures } = useMemo(
    () => splitDirectory(content.data ?? []),
    [content.data],
  );
  const topics = Object.keys(procedureTopics).filter((topic) =>
    procedures.some(({ procedure }) => procedure.topic === topic),
  );
  // Un valor de la dirección que ya no existe no deja la página vacía.
  const known: ProcedureFilters = {
    tema: topics.find((topic) => topic === filters.tema),
    distrito: districts.find(({ slug }) => slug === filters.distrito)?.slug,
    institucion: institutions.find(({ ref }) => ref === filters.institucion)?.ref,
  };
  const districtName = districts.find(({ slug }) => slug === known.distrito)?.name;
  const shownProcedures = filterProcedures(procedures, known, query);
  const shownInstitutions = filterInstitutions(institutions, procedures, known, query);
  const total = shownProcedures.length + shownInstitutions.length;
  const filtering = Boolean(known.tema || known.distrito || known.institucion || query.trim());
  const empty = institutions.length + procedures.length === 0;

  return (
    <div className="nc-page nc-content-page nc-security-page nc-tramites-page">
      <PageTitle
        eyebrow="SERVICIOS · HUÁNUCO"
        title="Trámites e instituciones"
        description="Qué necesitas, dónde se hace y cómo llegar, con la fuente oficial a la vista."
      />
      <div className="nc-tramites-hero">
        <label className="nc-list-search">
          <Search aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Ej. DNI, RUC, municipalidad…"
            aria-label="Buscar un trámite o una institución"
          />
        </label>
        <Select
          label="Distrito"
          all="Todos los distritos"
          value={known.distrito}
          options={districts.map(({ slug, name }) => [slug, name])}
          onChange={(distrito) => onChange({ ...known, distrito })}
        />
        <Select
          label="Institución"
          all="Todas las instituciones"
          value={known.institucion}
          options={institutions.map(({ ref, title }) => [ref, title])}
          onChange={(institucion) => onChange({ ...known, institucion })}
        />
        <p>NexoCiudad informa y orienta. No recibe documentos, pagos ni solicitudes oficiales.</p>
      </div>
      {topics.length > 0 && (
        <div className="nc-filter-chips" role="group" aria-label="Filtrar por categoría">
          {[undefined, ...topics].map((topic) => (
            <Button
              key={topic ?? "todo"}
              type="button"
              size="sm"
              variant={known.tema === topic ? "default" : "outline"}
              aria-pressed={known.tema === topic}
              onClick={() => onChange({ ...known, tema: topic })}
            >
              {topic ? procedureTopics[topic] : "Todo"}
            </Button>
          ))}
        </div>
      )}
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
      {content.data && total === 0 && (
        <EmptyState
          title={
            empty ? "Estamos revisando el directorio" : "No encontramos nada con estos filtros"
          }
          description={
            empty
              ? "Cada institución y trámite se publica después de comprobarlo en su fuente oficial."
              : "Prueba con otra palabra, otra categoría o todos los distritos."
          }
        />
      )}

      {shownProcedures.length > 0 && (
        <section>
          <SectionHeading title="Trámites útiles" />
          <ProcedureList items={shownProcedures} key={`${JSON.stringify(known)}${query}`} />
        </section>
      )}
      {shownInstitutions.length > 0 && (
        <section>
          <SectionHeading title="Instituciones importantes" />
          <Directory
            items={shownInstitutions}
            center={districtCenters[districtName ?? "Huánuco"]}
          />
        </section>
      )}
      {!filtering && institutions.some(({ point }) => point) && <Nearby items={institutions} />}

      <section className="nc-security-report">
        <Stethoscope aria-hidden="true" />
        <div>
          <h2>¿Buscas un hospital o un centro de salud?</h2>
          <p>Están en el directorio de Salud, con su dirección y su mapa.</p>
        </div>
        <Button asChild variant="outline">
          <Link to="/categoria/$slug" params={{ slug: "salud" }} hash="centros">
            Ver centros de salud
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </section>
      <section className="nc-security-report">
        <Flag aria-hidden="true" />
        <div>
          <h2>¿Un dato está mal?</h2>
          <p>
            Avísanos de una dirección, un teléfono, un horario o un enlace incorrecto. No envíes tu
            DNI, contraseñas ni documentos.
          </p>
        </div>
        <Button asChild>
          <Link
            to="/reportar"
            search={{ tipo: "correccion", ambito: "tramites", contenido: "/categoria/tramites" }}
          >
            Reportar un error
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </section>
    </div>
  );
}

export function Select({
  label,
  all,
  value,
  options,
  onChange,
}: {
  label: string;
  all: string;
  value: string | undefined;
  options: [string, string][];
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
        {options.map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" />
    </span>
  );
}

function ProcedureList({ items }: { items: Procedure[] }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="nc-health-grid">
        {(all ? items : items.slice(0, PAGE)).map((item) => (
          <li key={item.ref}>
            <ProcedureCard item={item} />
          </li>
        ))}
      </ul>
      {!all && items.length > PAGE && (
        <Button type="button" variant="outline" onClick={() => setAll(true)}>
          Ver los {items.length} trámites
        </Button>
      )}
    </>
  );
}

function ProcedureCard({ item }: { item: Procedure }) {
  const { procedure } = item;
  return (
    <article className="nc-community-card nc-tramite-card">
      <p className="nc-job-kicker">{procedureTopics[procedure.topic]}</p>
      <h3>
        <ItemLink item={item} className="">
          {item.title}
        </ItemLink>
      </h3>
      <p>{item.summary}</p>
      <ul className="nc-job-facts">
        {procedure.institution && (
          <li>
            <Building2 aria-hidden="true" />
            {procedure.institution.name}
          </li>
        )}
        <li>
          <Clock aria-hidden="true" />
          {procedure.modality ? modalityNames[procedure.modality] : `Modalidad: ${NOT_STATED}`}
        </li>
      </ul>
    </article>
  );
}

/** Marcador elegido en el mapa de un directorio. Al cerrar su ficha, el foco vuelve al marcador. */
export function useMapCard() {
  const [selected, setSelected] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  function close() {
    const pin = box.current?.querySelector<HTMLElement>(
      `[data-map-key="${CSS.escape(selected ?? "")}"]`,
    );
    setSelected(null);
    pin?.focus({ preventScroll: true });
  }
  function show(key: string) {
    setSelected(key);
    box.current?.scrollIntoView({ block: "center" });
  }
  return { selected, setSelected, box, close, show };
}

function Directory({ items, center }: { items: Institution[]; center: Coordinates | undefined }) {
  const [all, setAll] = useState(false);
  const { selected, setSelected, box, close, show } = useMapCard();
  const points = useMemo(
    () =>
      items.flatMap((item) =>
        item.point
          ? [
              {
                key: itemKey(item),
                kind: "institution" as const,
                title: item.title,
                point: item.point,
                institution: item.institution.type,
              },
            ]
          : [],
      ),
    [items],
  );
  const chosen = items.find((item) => itemKey(item) === selected && item.point);
  const types = Object.keys(institutionNames).filter((type) =>
    points.some(({ institution }) => institution === type),
  );
  const only = points.length === 1 ? points[0] : undefined;
  const unplaced = items.length - points.length;

  return (
    <>
      {points.length > 0 && (
        <div className="nc-tramites-map" ref={box}>
          <MapView
            points={points}
            selected={selected}
            focus={
              only ? { point: only.point, zoom: 16 } : center ? { point: center, zoom: 14 } : null
            }
            onSelect={setSelected}
          >
            {chosen && (
              <PopupCard
                key={selected}
                item={chosen}
                label={<InstitutionLabel type={chosen.institution.type} />}
                rows={[
                  ["Dirección", chosen.institution.address],
                  ["Distrito", chosen.district],
                  ["Horario", chosen.institution.hours],
                  ["Teléfono", chosen.institution.phone],
                ]}
                missing={NOT_STATED}
                onClose={close}
              />
            )}
          </MapView>
          <ul className="nc-map-legend" aria-label="Leyenda del mapa">
            {types.map((type) => (
              <li key={type}>
                <InstitutionLabel type={type} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="nc-security-note nc-tramites-count" role="status">
        {items.length} {items.length === 1 ? "institución" : "instituciones"} en la lista
        {unplaced > 0 && `, ${unplaced} con la ubicación pendiente de verificación`}.
      </p>
      <ul className="nc-security-contacts">
        {(all ? items : items.slice(0, PAGE)).map((item) => (
          <li key={item.ref}>
            <InstitutionCard item={item} onShow={() => show(itemKey(item))} />
          </li>
        ))}
      </ul>
      {!all && items.length > PAGE && (
        <Button type="button" variant="outline" onClick={() => setAll(true)}>
          Ver las {items.length} instituciones
        </Button>
      )}
    </>
  );
}

export function CallButton({ item }: { item: CityItem }) {
  const { phone, phoneHref } = item.institution ?? item.business ?? item.terminal ?? {};
  if (!phone) return null;
  return (
    <Button asChild variant="outline">
      <a href={phoneHref} aria-label={`Llamar a ${item.title}: ${phone}`}>
        <Phone aria-hidden="true" />
        {phone}
      </a>
    </Button>
  );
}

export function DirectionsButton({ item }: { item: CityItem }) {
  if (!item.point) return null;
  return (
    <Button asChild variant="outline">
      <a
        href={directionsUrl(item.point)}
        target="_blank"
        rel="noreferrer"
        aria-label={`Cómo llegar a ${item.title} (en otra pestaña)`}
      >
        <Navigation aria-hidden="true" />
        Cómo llegar
      </a>
    </Button>
  );
}

function InstitutionCard({ item, onShow }: { item: Institution; onShow: () => void }) {
  const { institution } = item;
  return (
    <article className="nc-security-contact nc-tramite-institution">
      <InstitutionMark type={institution.type} />
      <h3>
        <ItemLink item={item} className="">
          {item.title}
        </ItemLink>
      </h3>
      <p>
        {institution.address
          ? [institution.address, item.district].filter(Boolean).join(", ")
          : `${item.district}. Dirección pendiente de verificación`}
      </p>
      <p>Horario: {institution.hours ?? NOT_STATED}</p>
      {!item.point && (
        <p className="nc-map-unplaced">
          <MapPinOff aria-hidden="true" />
          {LOCATION_PENDING}
        </p>
      )}
      <div className="nc-tramite-actions">
        <CallButton item={item} />
        <DirectionsButton item={item} />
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
      {institution.verifiedOn && <small>Verificado el {formatDay(institution.verifiedOn)}</small>}
    </article>
  );
}

/** Ficha del marcador elegido. Recibe el foco al abrirse; Escape o «Cerrar» lo devuelven. */
export function PopupCard({
  item,
  label,
  rows,
  missing,
  actions,
  directions = true,
  onClose,
}: {
  item: CityItem;
  label: ReactNode;
  rows: [string, string | null][];
  /** Lo que se muestra cuando falta un dato. */
  missing: string;
  actions?: ReactNode;
  /** `false` si llegar hasta ahí no tiene sentido, como a una vía cerrada. */
  directions?: boolean;
  onClose: () => void;
}) {
  const id = useId();
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    card.current?.focus({ preventScroll: true });
    card.current?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    <div
      ref={card}
      className="nc-map-card"
      role="dialog"
      aria-labelledby={id}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onClose();
      }}
    >
      <div className="nc-map-card-top">
        {label}
        <Button type="button" variant="ghost" size="icon" aria-label="Cerrar" onClick={onClose}>
          <X />
        </Button>
      </div>
      <h3 id={id}>{item.title}</h3>
      <dl>
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value ?? missing}</dd>
          </div>
        ))}
      </dl>
      <div className="nc-tramite-actions">
        {actions}
        {directions && <DirectionsButton item={item} />}
      </div>
      <ItemLink item={item} className="nc-map-card-link">
        Ver detalle
        <span className="sr-only"> de {item.title}</span>
        <ArrowRight aria-hidden="true" />
      </ItemLink>
    </div>
  );
}

export function Nearby({
  items,
  what = "las instituciones",
}: {
  items: CityItem[];
  /** Qué se ordena por cercanía. */
  what?: string;
}) {
  const [here, setHere] = useState<Coordinates | null>(null);
  const [status, setStatus] = useState<"idle" | "locating" | "failed">("idle");
  function locate() {
    if (!("geolocation" in navigator)) {
      setStatus("failed");
      return;
    }
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setStatus("idle");
        setHere([coords.latitude, coords.longitude]);
      },
      () => setStatus("failed"),
      { timeout: 10_000, maximumAge: 5 * 60_000 },
    );
  }
  return (
    <section>
      <SectionHeading title="Cerca de ti" />
      {here ? (
        <ol className="nc-tramite-links">
          {nearest(items, here).map(({ item, meters }) => (
            <li key={item.ref}>
              <ItemLink item={item} className="">
                {item.title}
              </ItemLink>
              <p>
                {distanceLabel(meters)} en línea recta
                {(item.institution ?? item.business)?.address &&
                  ` · ${(item.institution ?? item.business)?.address}`}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <div className="nc-tramites-near">
          <p>
            Usamos tu ubicación solo en este dispositivo para ordenar {what}. No se envía ni se
            guarda.
          </p>
          <Button type="button" variant="outline" disabled={status === "locating"} onClick={locate}>
            <LocateFixed aria-hidden="true" />
            {status === "locating" ? "Buscando…" : "Usar mi ubicación"}
          </Button>
        </div>
      )}
      <p role="status" className="nc-security-note">
        {status === "failed" && "No pudimos ver tu ubicación. Elige tu distrito en los filtros."}
      </p>
    </section>
  );
}
