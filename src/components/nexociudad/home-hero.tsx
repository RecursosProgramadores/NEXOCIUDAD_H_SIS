// Portada del inicio: la foto, el titular y la búsqueda cambian con el distrito elegido.
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, MapPin, Plus, Search, X } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { filterByDistrict, searchItems, searchWords, type CityItem } from "@/lib/city-content";
import { ALL_DISTRICTS } from "@/lib/district-choice";
import { facilitiesQuery } from "@/lib/health";
import { CategoryIcon, ItemLink, SearchForm, useCatalogs, useCityDistrict } from "./shared";
import { sceneFor, type Scene } from "./hero-scenes";

export function HomeHero({ items }: { items: CityItem[] }) {
  const { district, setDistrict } = useCityDistrict();
  const { districts } = useCatalogs();
  const everywhere = district === ALL_DISTRICTS;
  const scene = sceneFor(district);
  const names = districts.map(({ name }) => name);

  return (
    <section className="nc-hero" aria-label="Portada">
      <div className="nc-hero-scene" aria-hidden="true">
        <HeroPhoto scene={scene} />
        <svg className="nc-hero-cut" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id="nc-hero-tone" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--nc-hero-top)" />
              <stop offset="1" stopColor="var(--nc-navy)" />
            </linearGradient>
          </defs>
          <path className="nc-hero-edge" d="M0 0H53C45 30 46.5 62 41.5 100H0Z" />
          <path fill="url(#nc-hero-tone)" d="M0 0H52C44 30 45.6 62 40.4 100H0Z" />
        </svg>
        <svg className="nc-hero-ribbon" viewBox="0 0 1000 74" preserveAspectRatio="none">
          <path fill="var(--nc-turquoise)" d="M0 4C300 14 640 44 1000 60V67H0Z" />
          <path fill="var(--nc-amber)" d="M260 32C520 34 800 50 1000 52V67H260Z" />
          <path fill="var(--nc-navy)" d="M0 30C340 36 700 58 1000 62V74H0Z" />
        </svg>
      </div>

      <div className="nc-hero-content">
        <div className="nc-hero-places" role="group" aria-label="Elige tu distrito">
          {[ALL_DISTRICTS, ...names].map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={district === name}
              onClick={() => setDistrict(name)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="nc-hero-copy" key={district}>
          <h1>
            {scene.title[0]} <span>{scene.title[1]}</span>
          </h1>
          <p>
            Cierres de calle, avisos, agenda y servicios de {everywhere ? "tu distrito" : district},
            con su fuente.
          </p>
          <p className="nc-hero-fact">
            <MapPin aria-hidden="true" />
            {scene.fact ?? new Intl.ListFormat("es").format(names)}
          </p>
        </div>
        <HeroSearch items={items} place={everywhere ? "tu ciudad" : district} />
        <Link to="/reportar" className="nc-hero-report">
          <Plus aria-hidden="true" />
          Reportar algo que está pasando
        </Link>
      </div>
    </section>
  );
}

/** La foto nueva aparece sobre la anterior cuando ya cargó: el banner nunca queda vacío. */
function HeroPhoto({ scene }: { scene: Scene }) {
  // `turn` hace nueva cada foto aunque se vuelva a un distrito ya visto: así siempre avisa al cargar.
  const [shown, setShown] = useState<{ now: Scene; before: Scene | null; turn: number }>({
    now: scene,
    before: null,
    turn: 0,
  });
  const [ready, setReady] = useState(true);
  if (shown.now.large !== scene.large) {
    setShown({ now: scene, before: shown.now, turn: shown.turn + 1 });
    setReady(false);
  }
  return (
    <div className="nc-hero-photo">
      {shown.before && <HeroImage key={shown.turn - 1} scene={shown.before} />}
      <HeroImage
        key={shown.turn}
        scene={shown.now}
        className={ready ? "is-ready" : "is-waiting"}
        onLoad={() => setReady(true)}
      />
    </div>
  );
}

function HeroImage({ scene, ...props }: { scene: Scene; className?: string; onLoad?: () => void }) {
  return (
    <img
      src={scene.large}
      srcSet={`${scene.small} 800w, ${scene.large} 1600w`}
      sizes="(max-width: 760px) 100vw, 60vw"
      alt=""
      width={1600}
      height={900}
      fetchPriority="high"
      style={{ objectPosition: scene.focus }}
      {...props}
    />
  );
}

/** Mientras se escribe muestra hasta cinco coincidencias. Enter lleva a todas. */
function HeroSearch({ items, place }: { items: CityItem[]; place: string }) {
  const { district, setDistrict } = useCityDistrict();
  const { categories, getCategory } = useCatalogs();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const question = `¿Qué está pasando en ${place}?`;
  const typed = query.trim();
  const showing = open && searchWords(typed).join("").length > 1;
  // Los centros de salud pesan: solo se piden cuando alguien empieza a buscar.
  const facilities = useQuery({ ...facilitiesQuery, enabled: showing });
  const everything = showing
    ? searchItems([...items, ...(facilities.data ?? [])], typed, categories)
    : [];
  const matches = filterByDistrict(everything, district);
  const found = matches.slice(0, 5);
  const settled = showing && !facilities.isFetching;

  return (
    <div
      className="nc-hero-finder"
      onFocus={() => setOpen(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.preventDefault();
        input.current?.focus();
        setOpen(false);
      }}
    >
      <SearchForm className="nc-hero-search">
        <Search aria-hidden="true" />
        <input
          ref={input}
          name="q"
          type="search"
          autoComplete="off"
          enterKeyHint="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          aria-label={question}
          placeholder={question}
        />
        {query && (
          <button
            type="button"
            className="nc-hero-clear"
            aria-label="Borrar la búsqueda"
            onClick={() => {
              setQuery("");
              input.current?.focus();
            }}
          >
            <X aria-hidden="true" />
          </button>
        )}
        <Button type="submit" aria-label={typed ? "Buscar" : `Ver lo último en ${place}`}>
          <ArrowRight />
        </Button>
      </SearchForm>
      <p className="sr-only" role="status">
        {settled &&
          (matches.length
            ? `${matches.length} ${matches.length === 1 ? "resultado" : "resultados"} en ${place}`
            : `Sin resultados en ${place}`)}
      </p>
      {settled && !matches.length && (
        <div className="nc-hero-found nc-hero-none">
          <p>
            No hay nada sobre «{typed}» en {place}.
          </p>
          {everything.length > 0 && (
            <button
              type="button"
              className="nc-hero-all"
              onClick={() => {
                setDistrict(ALL_DISTRICTS);
                input.current?.focus();
              }}
            >
              Ver {everything.length} en otros distritos
            </button>
          )}
        </div>
      )}
      {found.length > 0 && (
        <ul className="nc-hero-found" aria-label="Sugerencias">
          {found.map((item) => (
            <li key={`${item.type}-${item.ref}`}>
              <ItemLink item={item} className="nc-hero-hit">
                <CategoryIcon name={getCategory(item.category)?.icon ?? "newspaper"} />
                <span>
                  <strong>{item.title}</strong>
                  <small>
                    {[getCategory(item.category)?.shortTitle ?? "Ciudad", item.district]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </span>
              </ItemLink>
            </li>
          ))}
          <li>
            <Link to="/buscar" search={{ q: typed }} className="nc-hero-all">
              {matches.length > found.length
                ? `Ver los ${matches.length} resultados`
                : "Abrir en el buscador"}
              <ArrowRight aria-hidden="true" />
            </Link>
          </li>
        </ul>
      )}
    </div>
  );
}
