import { useState } from "react";
import { ExternalLink, Info, MapPinOff, Play } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { CityItem, TourismInfo, TourismPhoto, TourismVideo } from "@/lib/city-content";
import { track } from "@/lib/analytics";
import { formatFullDate, topicNames, youtubeEmbed, youtubeUrl } from "@/lib/tourism";

import { MapView } from "./map-view";

const external = { target: "_blank", rel: "noopener noreferrer" } as const;

/** Foto principal de la ficha, con autoría y licencia a la vista. */
export function TourismPhotoFigure({
  photo,
  main,
  short,
}: {
  photo: TourismPhoto;
  main?: boolean;
  /** Solo el autor, sin la licencia. */
  short?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <figure className={`nc-tour-figure${main ? " is-main" : ""}`}>
      <img
        src={photo.url}
        alt={photo.alt}
        width={1280}
        height={800}
        {...(main ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
        onError={() => setFailed(true)}
      />
      <figcaption>
        {photo.place && `${photo.place}. `}
        Foto:{" "}
        {photo.sourceUrl ? (
          <a href={photo.sourceUrl} {...external}>
            {photo.author}
          </a>
        ) : (
          photo.author
        )}
        {!short && (
          <>
            ,{" "}
            {photo.licenseUrl ? (
              <a href={photo.licenseUrl} {...external}>
                {photo.license}
              </a>
            ) : (
              photo.license
            )}
          </>
        )}
      </figcaption>
    </figure>
  );
}

/** Lo que una ficha turística añade al detalle común. */
export function TourismDetails({ item, tourism }: { item: CityItem; tourism: TourismInfo }) {
  const { practical } = tourism;
  return (
    <>
      <ul className="nc-tour-topics" aria-label="Categorías">
        {tourism.topics.map((topic) => (
          <li key={topic}>{topicNames[topic] ?? topic}</li>
        ))}
      </ul>

      <h2>Cómo llegar</h2>
      <p>{tourism.howToGetThere ?? "Consultar antes de viajar."}</p>
      {item.point ? (
        <div className="nc-tour-map">
          <MapView
            points={[{ key: item.ref, kind: "place", title: item.title, point: item.point }]}
            selected={null}
            focus={{ point: item.point, zoom: 14 }}
            onSelect={() => undefined}
          />
        </div>
      ) : (
        <p className="nc-tour-notice">
          <MapPinOff aria-hidden="true" />
          Ubicación pendiente: aún no hemos comprobado el punto exacto en el mapa.
        </p>
      )}

      <h2>Para la visita</h2>
      <dl className="nc-tour-practical">
        {practical.facts.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value ?? "Consultar antes de viajar"}</dd>
          </div>
        ))}
      </dl>
      {practical.sourceUrl && practical.checkedOn && (
        <p className="nc-tour-small">
          Datos consultados el {formatFullDate(practical.checkedOn)} en{" "}
          <a href={practical.sourceUrl} {...external}>
            {new URL(practical.sourceUrl).hostname.replace(/^www\./, "")}
          </a>
          .
        </p>
      )}
      {tourism.safety && (
        <>
          <h2>Seguridad</h2>
          <p>{tourism.safety}</p>
        </>
      )}
      <p className="nc-tour-notice">
        <Info aria-hidden="true" />
        Esta información puede cambiar. Confirma horarios, tarifas y accesos antes de viajar.
      </p>

      {tourism.photos.length > 1 && (
        <>
          <h2>Más fotos</h2>
          <div className="nc-tour-gallery">
            {tourism.photos.slice(1).map((photo) => (
              <TourismPhotoFigure key={photo.url} photo={photo} />
            ))}
          </div>
        </>
      )}

      {tourism.videos.length > 0 && (
        <>
          <h2>Videos</h2>
          <div className="nc-tour-gallery">
            {tourism.videos.map((video) => (
              <YoutubeVideo key={video.id} video={video} />
            ))}
          </div>
        </>
      )}

      <h2>Fuentes</h2>
      <ul className="nc-tour-sources">
        {tourism.officialUrl && (
          <li>
            <a href={tourism.officialUrl} {...external}>
              Página oficial
            </a>
          </li>
        )}
        {tourism.sources.map((source) => (
          <li key={source.url}>
            <a href={source.url} {...external}>
              {source.title}
            </a>
            <small>
              {source.official ? "Fuente oficial" : "Referencia, no oficial"} · consultada el{" "}
              {formatFullDate(source.checkedOn)}
            </small>
          </li>
        ))}
      </ul>
      <p className="nc-tour-small">
        {tourism.verifiedOn
          ? `Ficha verificada por última vez el ${formatFullDate(tourism.verifiedOn)}.`
          : "Ficha sin fecha de verificación."}
      </p>
    </>
  );
}

/** El botón desaparece al pulsarlo: el foco pasa al reproductor. */
const focusOnMount = (frame: HTMLIFrameElement | null) => frame?.focus();

/** El reproductor se carga solo al pulsar: antes no se conecta con YouTube. */
export function YoutubeVideo({ video }: { video: TourismVideo }) {
  const [playing, setPlaying] = useState(false);
  return (
    <figure className="nc-tour-figure">
      {playing ? (
        <iframe
          ref={focusOnMount}
          src={youtubeEmbed(video.id)}
          title={video.title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        <button
          type="button"
          className="nc-tour-play"
          onClick={() => {
            setPlaying(true);
            track("video_play");
          }}
        >
          <Play aria-hidden="true" />
          <strong>
            <span className="sr-only">Reproducir: </span>
            {video.title}
          </strong>
          <small>Al reproducirlo te conectas con YouTube.</small>
        </button>
      )}
      <figcaption>
        {video.official ? "Canal oficial" : "Canal"}: {video.channel}
      </figcaption>
      <Button asChild variant="outline" size="sm">
        <a href={youtubeUrl(video.id)} {...external}>
          <ExternalLink />
          Ver en YouTube
        </a>
      </Button>
    </figure>
  );
}
