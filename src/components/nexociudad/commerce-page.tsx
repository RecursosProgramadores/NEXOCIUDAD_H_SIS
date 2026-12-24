import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Flag, MapPinOff, MessageCircle, Plus, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDay } from "@/lib/calendar";
import { itemKey, type CityItem, type LoadedContent } from "@/lib/city-content";
import {
  businesses,
  businessModes,
  businessTypes,
  filterBusinesses,
  homeAllies,
  MAX_ALLIES,
  sponsored,
  whatsappUrl,
  type Business,
  type BusinessFilters,
  type Sponsored,
} from "@/lib/commerce";
import { districtCenters, type Coordinates } from "@/lib/map-config";
import { LOCATION_PENDING } from "@/lib/procedures";
import { Select } from "./filters";
import { BusinessLabel, BusinessMark } from "./map-kind";
import { MapView } from "./map-view";
import { CallButton, DirectionsButton, Nearby, PopupCard, useMapCard } from "./procedures-page";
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

const PAGE = 12;
const MISSING = "No indicado";

/** Distingue lo pagado de lo editorial. Va en todo espacio patrocinado, sin excepciones. */
export const SponsorTag = ({ label }: { label: string }) => (
  <span className="nc-sponsor-tag">{label}</span>
);

export function WhatsappButton({ item }: { item: CityItem }) {
  const number = item.business?.whatsapp;
  if (!number) return null;
  return (
    <Button asChild variant="outline">
      <a
        href={whatsappUrl(number)}
        target="_blank"
        rel="noreferrer"
        aria-label={`Escribir por WhatsApp a ${item.title} (en otra pestaña)`}
      >
        <MessageCircle aria-hidden="true" />
        WhatsApp
      </a>
    </Button>
  );
}

export function CommercePage({
  initial,
  filters,
  onChange,
}: {
  initial?: LoadedContent;
  filters: BusinessFilters;
  onChange: (filters: BusinessFilters) => void;
}) {
  const [query, setQuery] = useState("");
  const content = useCityContent(initial);
  const { districts } = useCatalogs();
  const all = useMemo(() => businesses(content.data ?? []), [content.data]);
  const types = Object.keys(businessTypes).flatMap((type) => {
    const total = all.filter(({ business }) => business.type === type).length;
    return total ? [{ type, total }] : [];
  });
  // Un valor de la dirección que ya no existe no deja la página vacía.
  const known: BusinessFilters = {
    tema: types.find(({ type }) => type === filters.tema)?.type,
    distrito: districts.find(({ slug }) => slug === filters.distrito)?.slug,
    negocio: filters.negocio && filters.negocio in businessModes ? filters.negocio : undefined,
  };
  const districtName = districts.find(({ slug }) => slug === known.distrito)?.name;
  const shown = filterBusinesses(all, known, query);
  const paid = sponsored(shown);
  const filtering = Boolean(known.tema || known.distrito || known.negocio || query.trim());
  const news = (content.data ?? [])
    .filter((item) => item.type === "publication" && item.category === "comercio")
    .slice(0, 3);

  return (
    <div className="nc-page nc-content-page nc-security-page nc-tramites-page">
      <PageTitle
        eyebrow="DIRECTORIO · HUÁNUCO"
        title="Comercio y servicios"
        description="Negocios que el equipo comprobó: dónde están, cuándo abren y cómo contactarlos."
      />
      <ContentStatus content={content} />
      {content.data && all.length === 0 && <Opening />}

      {all.length > 0 && (
        <>
          <div className="nc-tramites-hero nc-biz-hero">
            <label className="nc-list-search">
              <Search aria-hidden="true" />
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Ej. restaurante, taller, hotel…"
                aria-label="Buscar un negocio"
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
              label="Tipo de atención"
              all="Cualquier atención"
              value={known.negocio}
              options={Object.entries(businessModes)}
              onChange={(negocio) => onChange({ ...known, negocio })}
            />
          </div>
          <ul className="nc-biz-types" aria-label="Filtrar por categoría">
            {types.map(({ type, total }) => (
              <li key={type}>
                <button
                  type="button"
                  aria-pressed={known.tema === type}
                  onClick={() =>
                    onChange({ ...known, tema: known.tema === type ? undefined : type })
                  }
                >
                  <BusinessMark type={type} />
                  {businessTypes[type]}
                  <small>
                    {total}
                    <span className="sr-only"> {total === 1 ? "negocio" : "negocios"}</span>
                  </small>
                </button>
              </li>
            ))}
          </ul>
          <p className="nc-results-count" role="status">
            {filtering && `${shown.length} ${shown.length === 1 ? "negocio" : "negocios"}`}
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
          {shown.length === 0 && (
            <EmptyState
              heading="h2"
              title="Ningún negocio con estos filtros"
              description="Prueba con otra palabra, otra categoría o todos los distritos."
            />
          )}
          <Paid key={`${JSON.stringify(known)}${query}`} items={paid} />
          {shown.length > 0 && (
            <section>
              <SectionHeading title="Directorio" />
              <Directory
                key={`${JSON.stringify(known)}${query}`}
                items={shown}
                center={districtCenters[districtName ?? "Huánuco"]}
              />
            </section>
          )}
          {!filtering && all.some(({ point }) => point) && (
            <Nearby items={all} what="los negocios" />
          )}
        </>
      )}

      {news.length > 0 && (
        <section>
          <SectionHeading title="Noticias de economía local" />
          <div className="nc-post-list">
            {news.map((item) => (
              <PostCard key={item.ref} item={item} compact />
            ))}
          </div>
        </section>
      )}

      {all.length > 0 && (
        <section className="nc-security-report">
          <Plus aria-hidden="true" />
          <div>
            <h2>¿Tienes un negocio?</h2>
            <p>La ficha básica es gratuita. El equipo comprueba los datos antes de publicarla.</p>
          </div>
          <Button asChild>
            <Link to="/comercio/registrar">
              Registrar mi negocio
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </section>
      )}
      {all.length > 0 && (
        <section className="nc-security-report">
          <Flag aria-hidden="true" />
          <div>
            <h2>¿Un dato está mal?</h2>
            <p>Avísanos si un negocio cerró, se mudó o cambió de teléfono u horario.</p>
          </div>
          <Button asChild variant="outline">
            <Link
              to="/reportar"
              search={{ tipo: "correccion", ambito: "comercio", contenido: "/categoria/comercio" }}
            >
              Reportar un error
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </section>
      )}
    </div>
  );
}

/** Directorio aún sin negocios: invita a ser de los primeros y explica cómo se publica. */
function Opening() {
  return (
    <>
      <section className="nc-biz-open">
        <div>
          <h2>El directorio abre con los primeros negocios verificados</h2>
          <p>
            Todavía no publicamos ninguno: cada uno se comprueba antes. Si tienes un negocio en
            Huánuco, registra el tuyo. La ficha básica es gratuita.
          </p>
          <Button asChild size="lg">
            <Link to="/comercio/registrar">
              <Plus aria-hidden="true" />
              Registrar mi negocio
            </Link>
          </Button>
        </div>
        <ol>
          <li>Envías los datos del negocio y una foto.</li>
          <li>El equipo llama o visita para comprobar que existe.</li>
          <li>Publicamos la ficha con su mapa y la fecha de verificación.</li>
        </ol>
      </section>
      <section>
        <SectionHeading title="¿Qué negocio tienes?" />
        <ul className="nc-biz-types">
          {Object.entries(businessTypes).map(([type, name]) => (
            <li key={type}>
              <Link to="/comercio/registrar" search={{ categoria: type }}>
                <BusinessMark type={type} />
                {name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function Photo({ item }: { item: Business }) {
  const { image, type } = item.business;
  return (
    <div className="nc-biz-photo">
      {image ? (
        <img src={image.url} alt={image.alt} loading="lazy" decoding="async" />
      ) : (
        <BusinessMark type={type} />
      )}
    </div>
  );
}

function SponsoredCard({ item, promotion }: Sponsored) {
  return (
    <article className="nc-biz-card nc-biz-card--paid">
      <Photo item={item} />
      <div className="nc-biz-body">
        <SponsorTag label={promotion.label} />
        <h3>
          <ItemLink item={item} className="">
            {item.title}
          </ItemLink>
        </h3>
        <span className="nc-biz-meta">
          {[item.kind, item.district].filter(Boolean).join(" · ")}
        </span>
        {promotion.offer && <p className="nc-biz-offer">{promotion.offer}</p>}
        <div className="nc-tramite-actions">
          <CallButton item={item} />
          <WhatsappButton item={item} />
        </div>
        <small>Vigente hasta el {formatDay(promotion.endsOn)}</small>
      </div>
    </article>
  );
}

/** Una sola franja, corta: lo pagado no debe tapar el directorio. */
function Paid({ items }: { items: Sponsored[] }) {
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  return (
    <section className="nc-biz-paid">
      <SectionHeading title="Destacados y ofertas vigentes" />
      <p>Espacio pagado por los negocios. No es una recomendación de NexoCiudad.</p>
      <ul className="nc-biz-grid">
        {(all ? items : items.slice(0, MAX_ALLIES)).map((entry) => (
          <li key={entry.item.ref}>
            <SponsoredCard {...entry} />
          </li>
        ))}
      </ul>
      {!all && items.length > MAX_ALLIES && (
        <Button type="button" variant="outline" onClick={() => setAll(true)}>
          Ver los {items.length} destacados
        </Button>
      )}
    </section>
  );
}

/** Inicio: como máximo cuatro aliados vigentes. Sin ninguno, no ocupa sitio. */
export function AlliesStrip({ items }: { items: CityItem[] }) {
  const allies = homeAllies(items);
  if (!allies.length) return null;
  return (
    <section className="nc-biz-paid nc-biz-allies">
      <SectionHeading
        title="Aliados de NexoCiudad"
        action={
          <Link to="/categoria/$slug" params={{ slug: "comercio" }} className="nc-text-link">
            Ver el directorio
            <ArrowRight aria-hidden="true" />
          </Link>
        }
      />
      <p>Espacio pagado por los negocios. No es una recomendación de NexoCiudad.</p>
      <ul className="nc-biz-grid">
        {allies.map((entry) => (
          <li key={entry.item.ref}>
            <SponsoredCard {...entry} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Directory({ items, center }: { items: Business[]; center: Coordinates | undefined }) {
  const [all, setAll] = useState(false);
  const { selected, setSelected, box, close, show } = useMapCard();
  const points = useMemo(
    () =>
      items.flatMap((item) =>
        item.point
          ? [
              {
                key: itemKey(item),
                kind: "business" as const,
                title: item.title,
                point: item.point,
                business: item.business.type,
              },
            ]
          : [],
      ),
    [items],
  );
  const chosen = items.find((item) => itemKey(item) === selected && item.point);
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
                label={<BusinessLabel type={chosen.business.type} />}
                rows={[
                  ["Dirección", chosen.business.address],
                  ["Horario", chosen.business.hours],
                ]}
                missing={MISSING}
                actions={<CallButton item={chosen} />}
                onClose={close}
              />
            )}
          </MapView>
        </div>
      )}
      <p className="nc-security-note nc-tramites-count" role="status">
        {items.length} {items.length === 1 ? "negocio" : "negocios"} en orden alfabético
        {unplaced > 0 && `, ${unplaced} sin punto en el mapa`}.
      </p>
      <ul className="nc-biz-grid" aria-label="Lista de negocios">
        {(all ? items : items.slice(0, PAGE)).map((item) => (
          <li key={item.ref}>
            <BusinessCard item={item} onShow={() => show(itemKey(item))} />
          </li>
        ))}
      </ul>
      {!all && items.length > PAGE && (
        <Button type="button" variant="outline" onClick={() => setAll(true)}>
          Ver los {items.length} negocios
        </Button>
      )}
    </>
  );
}

function BusinessCard({ item, onShow }: { item: Business; onShow: () => void }) {
  const { business } = item;
  return (
    <article className="nc-biz-card">
      <Photo item={item} />
      <div className="nc-biz-body">
        <span className="nc-biz-meta">
          {[item.kind, item.district].filter(Boolean).join(" · ")}
        </span>
        <h3>
          <ItemLink item={item} className="">
            {item.title}
          </ItemLink>
        </h3>
        <p>{item.summary}</p>
        <span className="nc-biz-meta">{business.address ?? businessModes[business.mode]}</span>
        {business.hours && <span className="nc-biz-meta">{business.hours}</span>}
        {business.mode === "local" && !item.point && (
          <span className="nc-biz-meta">
            <MapPinOff aria-hidden="true" size={15} style={{ display: "inline" }} />{" "}
            {LOCATION_PENDING}
          </span>
        )}
        {item.point && (
          <div className="nc-tramite-actions">
            <DirectionsButton item={item} />
            <Button
              type="button"
              variant="ghost"
              aria-label={`Ver en el mapa: ${item.title}`}
              onClick={onShow}
            >
              Ver en el mapa
            </Button>
          </div>
        )}
        {business.verifiedOn && <small>Verificado el {formatDay(business.verifiedOn)}</small>}
      </div>
    </article>
  );
}
