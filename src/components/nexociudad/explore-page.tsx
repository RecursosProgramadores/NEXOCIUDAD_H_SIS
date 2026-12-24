import { Link } from "@tanstack/react-router";
import { ArrowRight, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { TourismPhoto } from "@/lib/city-content";
import type { CityCategory } from "@/lib/nexociudad-data";
import { powerPhotos } from "@/lib/power-photos";
import { PhotoCredits } from "./photo-credits";
import { CategoryIcon, SearchForm, useCatalogs } from "./shared";

/** El tema que abre cada grupo, con una foto tomada en la región. */
const covers: Record<string, TourismPhoto> = {
  transito: powerPhotos.titoJaime,
  electricidad: powerPhotos.noche,
  eventos: powerPhotos.sanSebastian,
  turismo: powerPhotos.plaza,
};
const tones: Record<string, string> = {
  Ciudad: "navy",
  Servicios: "teal",
  Comunidad: "mint",
  Guías: "amber",
};

/** Olas del Huallaga: se repiten cada 600 unidades para poder moverse sin salto. */
function Waves() {
  return (
    <svg
      className="nc-waves"
      viewBox="0 0 1200 60"
      preserveAspectRatio="none"
      fill="currentColor"
      aria-hidden="true"
    >
      <path className="is-back" d="M0 26Q150-6 300 26T600 26T900 26T1200 26V60H0Z" />
      <path className="is-front" d="M0 36Q150 62 300 36T600 36T900 36T1200 36V60H0Z" />
    </svg>
  );
}

export function ExplorePage() {
  const { categories } = useCatalogs();
  const groups = [...new Set(categories.map(({ group }) => group))];
  return (
    <div className="nc-page nc-content-page nc-explore-page">
      <header className="nc-explore-hero">
        <img src={powerPhotos.amarilis.url} alt="" width={960} height={720} fetchPriority="high" />
        <div>
          <h1>Tu ciudad, en {categories.length} temas.</h1>
          <SearchForm className="nc-hero-search">
            <Search aria-hidden="true" />
            <input name="q" type="search" aria-label="¿Qué buscas?" placeholder="¿Qué buscas?" />
            <Button type="submit" aria-label="Buscar">
              <ArrowRight />
            </Button>
          </SearchForm>
        </div>
        <Waves />
      </header>
      {groups.map((group) => {
        // Primero el tema con foto: ocupa el espacio grande.
        const items = categories
          .filter((category) => category.group === group)
          .sort((a, b) => Number(b.slug in covers) - Number(a.slug in covers));
        return (
          <section key={group} className={`nc-explore-section is-${tones[group] ?? "navy"}`}>
            <h2>{group}</h2>
            <ul>
              {items.map((category) => (
                <li key={category.slug}>
                  <Tile category={category} photo={covers[category.slug]} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <PhotoCredits
        photos={[powerPhotos.amarilis, ...Object.values(covers)]}
        intro="Tomadas en la región, de Wikimedia Commons, recortadas:"
      />
    </div>
  );
}

function Tile({ category, photo }: { category: CityCategory; photo: TourismPhoto | undefined }) {
  return (
    <Link
      to="/categoria/$slug"
      params={{ slug: category.slug }}
      className={`nc-tile${photo ? " has-photo" : ""}`}
    >
      {photo && (
        <img src={photo.url} alt="" width={960} height={720} loading="lazy" decoding="async" />
      )}
      <Waves />
      <span className="nc-tile-icon">
        <CategoryIcon name={category.icon} />
      </span>
      <strong>{category.shortTitle}</strong>
    </Link>
  );
}
