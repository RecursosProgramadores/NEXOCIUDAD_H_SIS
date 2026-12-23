import type { ReactNode } from "react";

import type { TourismPhoto } from "@/lib/city-content";

/** Autoría y licencia de las fotos de una página, plegadas para no estorbar. */
export function PhotoCredits({
  photos,
  intro,
  children,
}: {
  photos: TourismPhoto[];
  intro: string;
  children?: ReactNode;
}) {
  return (
    <details className="nc-photo-credits">
      <summary>Créditos de las fotos</summary>
      <p>{intro}</p>
      <ul>
        {photos.map(({ url, place, author, license, licenseUrl, sourceUrl }) => (
          <li key={url}>
            <a href={sourceUrl!} target="_blank" rel="noreferrer">
              {place}
            </a>
            , {author},{" "}
            <a href={licenseUrl!} target="_blank" rel="noreferrer">
              {license}
            </a>
          </li>
        ))}
      </ul>
      {children}
    </details>
  );
}
