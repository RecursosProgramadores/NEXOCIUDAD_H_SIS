import { useId, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, ChevronDown, MapPin, Newspaper, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatDay, toLimaDay } from "@/lib/calendar";
import { ALL_DISTRICTS } from "@/lib/district-choice";
import {
  emptyNewsFilters,
  filterNews,
  isFiltered,
  newsTopic,
  splitNews,
  topicOptions,
  type LoadedNews,
  type NewsFilters,
  type NewsItem,
} from "@/lib/news";
import {
  CategoryIcon,
  ContentStatus,
  EmptyState,
  PageTitle,
  SectionHeading,
  StatusTag,
  useCatalogs,
} from "./shared";
import { useNews } from "./use-news";

const PAGE = 9;

/** Foto con permiso o, si no hay, un fondo de marca: nunca una foto de relleno. */
function NewsImage({ item, large }: { item: NewsItem; large: boolean }) {
  const [failed, setFailed] = useState(false);
  const category = useCatalogs().getCategory(item.category);
  const { image } = item.news;
  if (!image || failed)
    return (
      <div className="nc-news-media is-empty" aria-hidden="true">
        <CategoryIcon name={category?.icon ?? "newspaper"} />
      </div>
    );
  return (
    <figure className="nc-news-media">
      <img
        src={image.url}
        alt={image.alt}
        loading={large ? "eager" : "lazy"}
        decoding="async"
        onError={() => setFailed(true)}
      />
      <figcaption>
        Foto: {image.author}, {image.license}
      </figcaption>
    </figure>
  );
}

export function NewsCard({ item, large = false }: { item: NewsItem; large?: boolean }) {
  const titleId = useId();
  const { news } = item;
  return (
    <article className={`nc-news-card${large ? " is-large" : ""}`} aria-labelledby={titleId}>
      <NewsImage item={item} large={large} />
      <div className="nc-news-body">
        <div className="nc-news-tags">
          <span className="nc-news-topic">{newsTopic(item.category)}</span>
          <StatusTag tag={item.tag} />
        </div>
        <h3 id={titleId}>
          <Link to="/publicacion/$postId" params={{ postId: item.ref }}>
            {item.title}
          </Link>
        </h3>
        <p className="nc-news-summary">{item.summary}</p>
        <ul className="nc-news-meta">
          <li>
            <MapPin aria-hidden="true" />
            {item.district ?? "Toda la ciudad"}
          </li>
          <li>
            <CalendarDays aria-hidden="true" />
            <span>
              <time dateTime={news.publishedAt}>{item.dateLabel}</time>
              {news.editedAt && (
                <>
                  {" · Actualizada el "}
                  <time dateTime={news.editedAt}>{formatDay(toLimaDay(news.editedAt))}</time>
                </>
              )}
            </span>
          </li>
        </ul>
        <p className="nc-news-source">
          <strong>Fuente:</strong> {item.source.name}
          {news.originLabel && !item.source.name.startsWith(news.originLabel)
            ? ` · ${news.originLabel}`
            : ""}
        </p>
        <Link
          to="/publicacion/$postId"
          params={{ postId: item.ref }}
          className="nc-news-link"
          aria-label={`Leer noticia: ${item.title}`}
        >
          Leer noticia
          <ArrowRight aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

function NewsFiltersForm({
  items,
  filters,
  onChange,
}: {
  items: NewsItem[];
  filters: NewsFilters;
  onChange: (filters: NewsFilters) => void;
}) {
  const { districts } = useCatalogs();
  const set = (patch: Partial<NewsFilters>) => onChange({ ...filters, ...patch });
  return (
    <form
      className="nc-news-filters"
      role="search"
      aria-label="Buscar y filtrar noticias"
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
            placeholder="Título, tema o fuente"
            onChange={(event) => set({ q: event.target.value })}
          />
        </span>
      </label>
      <label className="nc-agenda-field">
        <span>Categoría</span>
        <span className="nc-select-wrap">
          <select value={filters.topic} onChange={(event) => set({ topic: event.target.value })}>
            <option value="">Todas</option>
            {topicOptions(items).map(([slug, label]) => (
              <option key={slug} value={slug}>
                {label}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" />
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
      {isFiltered(filters) && (
        <Button type="button" variant="ghost" onClick={() => onChange(emptyNewsFilters)}>
          <X />
          Quitar filtros
        </Button>
      )}
    </form>
  );
}

export function NewsPage({ initial }: { initial?: LoadedNews }) {
  const news = useNews(initial);
  const [filters, setFilters] = useState(emptyNewsFilters);
  const [visible, setVisible] = useState(PAGE);
  const items = useMemo(() => news.data ?? [], [news.data]);
  const filtered = isFiltered(filters);
  const found = useMemo(() => filterNews(items, filters), [items, filters]);
  const { featured, latest, updating } = useMemo(() => splitNews(items), [items]);
  // Al filtrar, una sola lista con todo lo que coincide; sin filtros, la portada.
  const list = filtered ? found : latest;
  const shown = list.slice(0, visible);
  const change = (next: NewsFilters) => {
    setFilters(next);
    setVisible(PAGE);
  };
  const total = filtered ? found.length : items.length - updating.length;

  return (
    <div className="nc-page nc-content-page nc-news-page">
      <PageTitle
        eyebrow="NOTICIAS · HUÁNUCO"
        title="Noticias y actualidad"
        description="Lo que pasa en la ciudad, verificado por el equipo y siempre con su fuente a la vista."
        action={
          <Button asChild variant="outline">
            <Link to="/reportar">Avisar de un hecho</Link>
          </Button>
        }
      />
      <ContentStatus content={news} />

      {news.data && items.length === 0 && (
        <EmptyState
          heading="h2"
          icon={<Newspaper />}
          title="Aún no hay noticias publicadas"
          description="Cada noticia se verifica antes de salir. Aquí aparecerán las primeras."
        />
      )}

      {items.length > 0 && (
        <>
          <NewsFiltersForm items={items} filters={filters} onChange={change} />
          <p className="nc-agenda-count" role="status">
            {total === 1 ? "1 noticia" : `${total} noticias`}
            {filtered ? " con estos filtros" : " de actualidad"}
          </p>

          {!filtered && featured.length > 0 && (
            <section aria-labelledby="nc-destacadas" className="nc-news-featured">
              <h2 id="nc-destacadas" className="sr-only">
                Destacadas
              </h2>
              {featured.map((item, index) => (
                <NewsCard key={item.ref} item={item} large={index === 0} />
              ))}
            </section>
          )}

          {list.length > 0 && (
            <section className="nc-news-section">
              <SectionHeading title={filtered ? "Resultados" : "Últimas noticias"} />
              <div className="nc-news-grid">
                {shown.map((item) => (
                  <NewsCard key={item.ref} item={item} />
                ))}
              </div>
              {list.length > shown.length && (
                <div className="nc-news-more">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setVisible((count) => count + PAGE)}
                  >
                    Ver más noticias
                  </Button>
                  <p role="status">
                    Mostrando {shown.length} de {list.length}
                  </p>
                </div>
              )}
            </section>
          )}

          {filtered && list.length === 0 && (
            <EmptyState
              heading="h2"
              title="Ninguna noticia con estos filtros"
              description="Prueba con otra categoría u otro distrito, o quita los filtros."
            />
          )}

          {!filtered && updating.length > 0 && (
            <section className="nc-news-section">
              <SectionHeading title="En actualización" />
              <p className="nc-news-note">
                Estamos corrigiendo o ampliando estas noticias. No las tomes como la situación
                actual.
              </p>
              <div className="nc-news-grid">
                {updating.map((item) => (
                  <NewsCard key={item.ref} item={item} />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <aside className="nc-news-method" aria-labelledby="nc-metodo">
        <h2 id="nc-metodo">Cómo publicamos</h2>
        <p>
          Comprobamos la fuente, la fecha y el lugar, escribimos el texto nosotros y otra revisión
          lo aprueba. Si encuentras un error, cada noticia tiene un botón para avisarnos.
        </p>
      </aside>
    </div>
  );
}
