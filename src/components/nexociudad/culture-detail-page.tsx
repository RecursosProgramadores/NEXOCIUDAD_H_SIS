import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, ExternalLink, FileText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatClock, routeSummary } from "@/lib/agenda";
import { formatDay } from "@/lib/calendar";
import type { LoadedContent } from "@/lib/city-content";
import {
  activitiesFor,
  cultureTypeLabels,
  NEGRITOS_NOTICE,
  networkName,
  organizationStatus,
  periodFor,
  type CultureItem,
  type LoadedCulture,
} from "@/lib/culture";
import { cultureCrumbs } from "@/lib/seo";
import { Breadcrumbs } from "./breadcrumbs";
import { ConfirmationBadge } from "./agenda-page";
import { CultureCard } from "./culture-page";
import { useAgendaActivities, useCulture } from "./use-culture";
import { SectionHeading } from "./shared";
import { TourismPhotoFigure, YoutubeVideo } from "./tourism-detail";

const statusText = {
  confirmed: "Confirmado por quien organiza.",
  pending_confirmation: "Las fechas aún no están confirmadas. Revisa la Agenda antes de ir.",
  changed: "Hubo cambios. Revisa las fechas en la Agenda.",
  cancelled: "Cancelado. Sus fechas no siguen vigentes.",
  finished: "Ya terminó. Se conserva su historia.",
};

export function CultureDetailPage({
  item,
  initial,
  initialCulture,
}: {
  item: CultureItem;
  initial?: LoadedContent;
  initialCulture?: LoadedCulture;
}) {
  const { activities } = useAgendaActivities(initial);
  const culture = useCulture(initialCulture);
  const own = activitiesFor(activities, item.slug);
  const period = periodFor(item, own);
  const related = (culture.data ?? [])
    .filter(
      (other) =>
        other.slug !== item.slug &&
        (item.negritos
          ? other.negritos
          : other.type === item.type || (item.christmas && other.christmas)),
    )
    .slice(0, 3);
  const facts: [string, string | null][] = [
    ["Tipo", cultureTypeLabels[item.type] ?? "Cultura"],
    ["También conocida como", item.altName],
    ["Cofradía o agrupación", item.brotherhood],
    ["Tradición o personaje", item.tradition],
    ["Organiza", item.organizer],
    ["Responsable", item.responsible],
    ["Barrio o comunidad", item.neighborhood],
    ["Distrito", item.district ?? (item.negritos ? "Por confirmar" : "Toda la ciudad")],
    ["Lugar", item.place ? [item.place.name, item.place.address].filter(Boolean).join(", ") : null],
    [
      period ? "Fechas" : "Fecha",
      period ?? (item.negritos ? "Fecha por confirmar" : "Por confirmar"),
    ],
    ["Contacto", item.publicContact],
  ];
  const photos = item.gallery.filter((photo) => photo.url !== item.image?.url);

  return (
    <article
      className={`nc-page nc-content-page nc-detail-page nc-culture-detail${item.negritos ? " is-negritos" : ""}`}
    >
      <Breadcrumbs crumbs={cultureCrumbs(item)} />
      <div className="nc-detail-layout">
        <div className="nc-detail-main">
          <div className="nc-detail-kicker">
            <span>{cultureTypeLabels[item.type] ?? "Cultura"}</span>
            {item.christmas && <span className="nc-culture-tag is-season">Navidad en Huánuco</span>}
          </div>
          <h1>{item.name}</h1>
          <p className="nc-detail-summary">{item.summary}</p>
          {item.image && <TourismPhotoFigure photo={item.image} main short={item.negritos} />}

          <div className={`nc-agenda-status-box is-${item.status}`}>
            {item.negritos && item.status !== "changed" && item.status !== "cancelled" ? (
              <>
                <strong>{organizationStatus(item).label}</strong>
                <p>
                  {item.status === "pending_confirmation"
                    ? NEGRITOS_NOTICE
                    : "La organización confirmó estos datos."}{" "}
                  No es un registro oficial del Estado.
                </p>
              </>
            ) : (
              <>
                <ConfirmationBadge confirmation={item.status} />
                <p>{statusText[item.status]}</p>
              </>
            )}
            {item.changeNote && (item.status === "changed" || item.status === "cancelled") && (
              <p>
                <strong>{item.status === "cancelled" ? "Motivo:" : "Qué cambió:"}</strong>{" "}
                {item.changeNote}
              </p>
            )}
          </div>

          <div className="nc-detail-body">
            <h2>Historia y contexto</h2>
            {item.history.trim() ? (
              item.history
                .split(/\n\s*\n/)
                .filter((paragraph) => paragraph.trim())
                .map((paragraph, index) => <p key={index}>{paragraph.trim()}</p>)
            ) : (
              <p className="nc-agenda-help">El equipo aún está documentando su historia.</p>
            )}

            <dl className="nc-culture-facts">
              {facts
                .filter((fact): fact is [string, string] => Boolean(fact[1]))
                .map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
            </dl>

            {item.socials.length > 0 && (
              <>
                <h2>Redes oficiales</h2>
                <ul className="nc-route-socials">
                  {item.socials.map((url) => (
                    <li key={url}>
                      <a href={url} rel="noopener noreferrer" className="nc-culture-link">
                        {networkName(url)}
                        <ExternalLink aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}

            <h2 id="fechas">Fechas y presentaciones</h2>
            {own.length ? (
              <ol className="nc-culture-dates">
                {own.map((activity) => {
                  const route = routeSummary(activity);
                  return (
                    <li
                      key={activity.ref}
                      className={activity.agenda?.cancelled ? "is-cancelled" : ""}
                    >
                      <time dateTime={activity.days.first}>
                        <strong>{formatDay(activity.days.first)}</strong>
                        {!activity.agenda?.allDay && (
                          <span>{formatClock(activity.agenda?.startsAt ?? activity.date)}</span>
                        )}
                      </time>
                      <div>
                        <p className="nc-culture-date-title">{activity.title}</p>
                        <p>
                          {activity.agenda?.startPoint ??
                            activity.agenda?.venue ??
                            "Lugar por confirmar"}
                          {activity.district ? ` · ${activity.district}` : ""}
                        </p>
                        {route && <p className="nc-agenda-help">Recorrido: {route}</p>}
                        {activity.agenda?.changeNote && (
                          <p className="nc-agenda-help">{activity.agenda.changeNote}</p>
                        )}
                        <ConfirmationBadge
                          confirmation={activity.agenda?.confirmation ?? "pending_confirmation"}
                        />
                      </div>
                      <Link
                        to="/evento/$slug"
                        params={{ slug: activity.ref }}
                        className="nc-culture-link"
                        aria-label={`Ver en Agenda: ${activity.title}, ${formatDay(activity.days.first)}`}
                      >
                        Ver en Agenda
                        <ArrowRight aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="nc-agenda-help">
                {item.negritos && <strong>Fecha por confirmar. </strong>}
                No hay fechas próximas publicadas. Cuando el equipo confirme una, aparecerá aquí y
                en la Agenda.
              </p>
            )}
            {own.length > 0 && (
              <Button asChild variant="outline">
                <Link to="/agenda" search={{ cultura: item.slug }}>
                  <CalendarDays />
                  Ver todas sus fechas en la Agenda
                </Link>
              </Button>
            )}

            {photos.length > 0 && (
              <>
                <h2>Galería</h2>
                <div className="nc-tour-gallery">
                  {photos.map((photo) => (
                    <TourismPhotoFigure key={photo.url} photo={photo} short={item.negritos} />
                  ))}
                </div>
              </>
            )}

            {(item.videos.length > 0 || item.externalVideo) && (
              <>
                <h2>Videos</h2>
                <div className="nc-tour-gallery">
                  {item.videos.map((video) => (
                    <YoutubeVideo key={video.id} video={video} />
                  ))}
                </div>
                {item.externalVideo && (
                  <p>
                    <a
                      className="nc-agenda-source"
                      href={item.externalVideo}
                      rel="noopener noreferrer"
                    >
                      Ver el video de referencia
                      <ExternalLink aria-hidden="true" />
                    </a>
                  </p>
                )}
              </>
            )}
            <p className="nc-agenda-updated">
              Actualizado el {item.updated}
              {item.verifiedOn ? ` · Datos verificados el ${formatDay(item.verifiedOn)}` : ""}
            </p>
          </div>
        </div>
        <aside className="nc-detail-side">
          <div className="nc-side-card nc-source-card">
            <span className="nc-side-icon">
              <FileText />
            </span>
            <span className="nc-eyebrow">FUENTE</span>
            <h3>{item.source.name}</h3>
            <p>Registrada y revisada por el equipo de NexoCiudad.</p>
            {item.consultedOn && <p>Consultada el {formatDay(item.consultedOn)}.</p>}
            {item.source.url && (
              <Button asChild variant="outline">
                <a href={item.source.url} rel="noopener noreferrer">
                  Abrir la fuente
                  <ArrowRight />
                </a>
              </Button>
            )}
          </div>
        </aside>
      </div>
      {related.length > 0 && (
        <section className="nc-related-section">
          <SectionHeading title={item.negritos ? "Otras cuadrillas" : "Eventos relacionados"} />
          <div className="nc-culture-grid">
            {related.map((other) => (
              <CultureCard key={other.slug} item={other} activities={activities} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
