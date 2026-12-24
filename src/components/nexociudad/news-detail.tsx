import { Link } from "@tanstack/react-router";
import { CalendarDays, History, MapPin, RefreshCw } from "lucide-react";

import type { NewsInfo } from "@/lib/city-content";
import { TourismPhotoFigure, YoutubeVideo } from "./tourism-detail";

/** Avisos que van antes del texto: quien lee debe saberlos primero. */
export function NewsNotices({ news }: { news: NewsInfo }) {
  return (
    <>
      {news.updating && (
        <div className="nc-news-notice is-updating" role="note">
          <RefreshCw aria-hidden="true" />
          <div>
            <strong>Noticia en actualización</strong>
            <p>{news.updateNote ?? "Estamos revisando esta información."}</p>
          </div>
        </div>
      )}
      {news.correction && (
        <div className="nc-news-notice" role="note">
          <History aria-hidden="true" />
          <div>
            <strong>Corrección del {news.correction.date}</strong>
            <p>{news.correction.note}</p>
          </div>
        </div>
      )}
    </>
  );
}

export function NewsDetails({ news }: { news: NewsInfo }) {
  // La primera foto ya encabeza la noticia.
  const gallery = news.gallery.slice(1);
  return (
    <>
      {news.fromCitizens && (
        <p className="nc-news-citizen">
          Esta noticia parte de un reporte ciudadano que el equipo verificó. No publicamos quién lo
          envió.
        </p>
      )}
      {gallery.length > 0 && (
        <section>
          <h2>Más fotos</h2>
          <div className="nc-news-gallery">
            {gallery.map((photo) => (
              <TourismPhotoFigure key={photo.url} photo={photo} />
            ))}
          </div>
        </section>
      )}
      {news.videos.length > 0 && (
        <section>
          <h2>{news.videos.length === 1 ? "Video" : "Videos"}</h2>
          {news.videos.map((video) => (
            <YoutubeVideo key={video.id} video={video} />
          ))}
        </section>
      )}
      {(news.place || news.event) && (
        <section>
          <h2>Relacionado</h2>
          <ul className="nc-news-related">
            {news.place && (
              <li>
                <Link to="/lugar/$slug" params={{ slug: news.place.slug }}>
                  <MapPin aria-hidden="true" />
                  <span>
                    <small>Lugar</small>
                    {news.place.name}
                  </span>
                </Link>
              </li>
            )}
            {news.event && (
              <li>
                <Link to="/evento/$slug" params={{ slug: news.event.slug }}>
                  <CalendarDays aria-hidden="true" />
                  <span>
                    <small>Agenda · {news.event.day}</small>
                    {news.event.title}
                  </span>
                </Link>
              </li>
            )}
          </ul>
        </section>
      )}
    </>
  );
}
