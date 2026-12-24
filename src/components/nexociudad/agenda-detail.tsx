import { Link } from "@tanstack/react-router";
import { ExternalLink, MapPinOff, PlayCircle } from "lucide-react";

import { formatClock, isAgendaItem, PENDING_LOCATION } from "@/lib/agenda";
import { formatDay } from "@/lib/calendar";
import type { AgendaInfo, CityItem } from "@/lib/city-content";
import type { Coordinates } from "@/lib/map-config";
import { AddToCalendar, ConfirmationBadge } from "./agenda-page";
import { MapView, type MapPoint } from "./map-view";

/** Lo que la agenda añade a la ficha de un evento: estado, recorrido, mapa y medios. */
export function AgendaDetails({ item, agenda }: { item: CityItem; agenda: AgendaInfo }) {
  const points: MapPoint[] = [];
  if (item.point) {
    points.push({
      key: `${item.ref}-inicio`,
      kind: "event",
      title: agenda.end ? `Inicio: ${agenda.startPoint ?? item.title}` : item.title,
      point: item.point,
    });
  }
  if (agenda.end) {
    points.push({
      key: `${item.ref}-llegada`,
      kind: "event",
      title: `Llegada: ${agenda.endPoint ?? item.title}`,
      point: agenda.end,
    });
  }
  const steps = [agenda.startPoint, ...agenda.stops, agenda.endPoint].filter(
    (step): step is string => Boolean(step),
  );
  const center: Coordinates | null = item.point;
  return (
    <div className="nc-agenda-detail">
      <div className={`nc-agenda-status-box is-${agenda.confirmation}`}>
        <ConfirmationBadge confirmation={agenda.confirmation} />
        {agenda.changeNote &&
          (agenda.confirmation === "changed" || agenda.confirmation === "cancelled") && (
            <p>
              <strong>{agenda.cancelled ? "Motivo de la cancelación:" : "Qué cambió:"}</strong>{" "}
              {agenda.changeNote}
            </p>
          )}
        {agenda.confirmation === "pending_confirmation" && (
          <p>La fecha aún no está confirmada por quien organiza. Vuelve a revisarla antes de ir.</p>
        )}
        {agenda.verifiedOn && (
          <p className="nc-agenda-updated">Datos verificados el {formatDay(agenda.verifiedOn)}</p>
        )}
        {isAgendaItem(item) && <AddToCalendar item={item} />}
      </div>

      {agenda.image && (
        <figure className="nc-agenda-figure">
          <img src={agenda.image.url} alt={agenda.image.alt} loading="lazy" decoding="async" />
          <figcaption>{agenda.image.credit}</figcaption>
        </figure>
      )}

      {agenda.group && (
        <>
          <h2>{agenda.group.name}</h2>
          <p>{agenda.group.summary}</p>
          <p>
            <Link
              to="/cultura/$slug"
              params={{ slug: agenda.group.slug }}
              className="nc-culture-link"
            >
              Conocer el evento
            </Link>
          </p>
        </>
      )}

      {steps.length > 0 && (
        <>
          <h2>{steps.length > 1 ? "Recorrido" : "Punto de inicio"}</h2>
          <ol className="nc-agenda-route">
            {steps.map((step, index) => (
              <li key={`${index}-${step}`}>
                <span>
                  {index === 0
                    ? "Inicio"
                    : index === steps.length - 1 && agenda.endPoint
                      ? "Llegada"
                      : "Paso"}
                </span>
                {step}
                {index === 0 && !agenda.allDay && <small> · {formatClock(agenda.startsAt)}</small>}
              </li>
            ))}
          </ol>
        </>
      )}

      <h2 id="mapa">Mapa</h2>
      {center ? (
        <>
          <div className="nc-tour-map">
            <MapView
              points={points}
              routes={agenda.route ? [{ key: item.ref, path: agenda.route }] : []}
              selected={null}
              focus={{ point: center, zoom: agenda.route || agenda.end ? 15 : 16 }}
              onSelect={() => undefined}
            />
          </div>
          {!agenda.route && agenda.end && (
            <p className="nc-agenda-help">
              Se muestran el inicio y la llegada. El trazado del recorrido aún no está comprobado.
            </p>
          )}
        </>
      ) : (
        <p className="nc-tour-notice">
          <MapPinOff aria-hidden="true" />
          {PENDING_LOCATION}.
        </p>
      )}

      {agenda.video && (
        <p>
          <a className="nc-agenda-source" href={agenda.video} rel="noopener noreferrer">
            <PlayCircle aria-hidden="true" />
            Ver video de referencia
            <ExternalLink aria-hidden="true" />
          </a>
        </p>
      )}
    </div>
  );
}
