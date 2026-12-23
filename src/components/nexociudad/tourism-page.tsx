import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ChevronDown, ImageOff, Info, MapPin, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  filterByCategory,
  type CityItem,
  type LoadedContent,
  type TourismInfo,
} from "@/lib/city-content";
import { normalizeText } from "@/lib/nexociudad-data";
import { filterTourism, tourismOptions, type TourismFilters } from "@/lib/tourism-filters";
import { topicNames } from "@/lib/tourism";
import {
  ContentStatus,
  EmptyState,
  ItemLink,
  PageTitle,
  PostCard,
  SectionHeading,
  useCityContent,
} from "./shared";

type TourismItem = CityItem & { tourism: TourismInfo };

const photoCredit = (photo: { author: string; license: string }) =>
  `Foto: ${photo.author}, ${photo.license}`;

const featuredPlaces = (items: CityItem[]) =>
  items
    .filter((item): item is TourismItem => (item.tourism?.featured ?? null) !== null)
    .sort((a, b) => (a.tourism.featured ?? 0) - (b.tourism.featured ?? 0));

/** Franja de la portada. Sin lugares destacados publicados no ocupa sitio. */
export function TourismStrip({ items }: { items: CityItem[] }) {
  const featured = featuredPlaces(items).slice(0, 3);
  if (!featured.length) return null;
  return (
    <section className="nc-reveal">
      <SectionHeading
        title="Lugares para conocer"
        action={
          <Link to="/categoria/$slug" params={{ slug: "turismo" }} className="nc-text-link">
            Ver todos los lugares
            <ArrowRight aria-hidden="true" />
          </Link>
        }
      />
      <div className="nc-tour-grid is-featured">
        {featured.map((item) => (
          <TourismCard key={item.ref} item={item} />
        ))}
      </div>
    </section>
  );
}

/** Portada de turismo: destacados, filtros por territorio y categoría, y lista completa. */
export function TourismPage({
  initial,
  filters,
  onChange,
}: {
  initial?: LoadedContent;
  filters: TourismFilters;
  onChange: (filters: TourismFilters) => void;
}) {
  const [query, setQuery] = useState("");
  const content = useCityContent(initial);
  const inCategory = filterByCategory(content.data ?? [], "turismo");
  const places = inCategory.filter((item): item is TourismItem => item.tourism !== undefined);
  const others = inCategory.filter((item) => item.tourism === undefined);
  const options = tourismOptions(places, filters.provincia);
  const results = filterTourism(places, filters, query);
  const filtering = !!(filters.provincia || filters.distrito || filters.tema || query.trim());
  const featured = featuredPlaces(places).slice(0, 6);

  return (
    <div className="nc-page nc-content-page nc-tourism-page">
      <PageTitle
        eyebrow="DEPARTAMENTO DE HUÁNUCO"
        title="Turismo y lugares"
        description="Lugares para conocer en el departamento, con su fuente y la fecha en que los verificamos."
      />
      <ContentStatus content={content} />
      {places.length > 0 && (
        <>
          <div className="nc-list-tools nc-tourism-tools">
            <label className="nc-list-search">
              <Search aria-hidden="true" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar un lugar..."
                aria-label="Buscar un lugar"
              />
            </label>
            <Picker
              label="Provincia"
              all="Todas las provincias"
              value={filters.provincia}
              options={options.provinces}
              onChange={(provincia) => onChange({ ...filters, provincia, distrito: undefined })}
            />
            <Picker
              label="Distrito"
              all="Todos los distritos"
              value={filters.distrito}
              options={options.districts}
              onChange={(distrito) => onChange({ ...filters, distrito })}
            />
            <Picker
              label="Categoría"
              all="Todas las categorías"
              value={filters.tema}
              options={options.topics}
              onChange={(tema) => onChange({ ...filters, tema })}
            />
          </div>
          {!filtering && featured.length > 0 && (
            <section>
              <SectionHeading title="Destacados" />
              <div className="nc-tour-grid is-featured">
                {featured.map((item) => (
                  <TourismCard key={item.ref} item={item} />
                ))}
              </div>
            </section>
          )}
          <section>
            <SectionHeading title={filtering ? "Resultados" : "Todos los lugares"} />
            <p className="nc-results-count" role="status">
              {results.length} {results.length === 1 ? "lugar" : "lugares"}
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
              <div className="nc-tour-grid">
                {results.map((item) => (
                  <TourismCard key={item.ref} item={item} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No hay lugares con estos filtros"
                description="Prueba con otra provincia, otra categoría u otro nombre."
              />
            )}
          </section>
          <p className="nc-tour-notice">
            <Info aria-hidden="true" />
            Horarios, tarifas y accesos pueden cambiar. Consulta antes de viajar.
          </p>
        </>
      )}
      {content.data && places.length === 0 && (
        <EmptyState
          heading="h2"
          title="Todavía no hay lugares publicados"
          description="El equipo está verificando las fichas. Aparecerán aquí cuando estén revisadas."
          icon={<MapPin />}
        />
      )}
      {others.length > 0 && (
        <section>
          <SectionHeading title="Más sobre turismo" />
          <div className="nc-post-list nc-post-list--wide">
            {others.map((item) => (
              <PostCard key={`${item.type}-${item.ref}`} item={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function TourismCard({ item }: { item: TourismItem }) {
  const { image, province, topics } = item.tourism;
  return (
    <ItemLink item={item} className="nc-tour-card">
      <TourismImage image={image} />
      <span className="nc-tour-card-body">
        <span className="nc-tour-topic">
          {topics
            .slice(0, 2)
            .map((topic) => topicNames[topic] ?? topic)
            .join(" · ")}
        </span>
        <strong>{item.title}</strong>
        <span className="nc-tour-place">
          <MapPin aria-hidden="true" />
          {[item.district, province?.name].filter(Boolean).join(", ")}
        </span>
        <span className="nc-tour-summary">{item.summary}</span>
        <small>
          Fuente: {item.source.name}
          {image && ` · ${photoCredit(image)}`}
        </small>
      </span>
    </ItemLink>
  );
}

function TourismImage({ image }: { image: TourismInfo["image"] }) {
  const [failed, setFailed] = useState(false);
  if (!image || failed)
    return (
      <span className="nc-tour-photo is-empty">
        <ImageOff aria-hidden="true" />
        Sin foto
      </span>
    );
  return (
    <img
      className="nc-tour-photo"
      src={image.url}
      alt={image.alt}
      width={640}
      height={400}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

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
  return (
    <label className="nc-select-wrap">
      <select
        aria-label={label}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value || undefined)}
      >
        <option value="">{all}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
        {/* Un filtro de la dirección que ya no tiene lugares no debe quedar oculto. */}
        {value && !options.some((option) => option.value === value) && (
          <option value={value}>{normalizeText(value).replace(/-/g, " ")}</option>
        )}
      </select>
      <ChevronDown aria-hidden="true" />
    </label>
  );
}
