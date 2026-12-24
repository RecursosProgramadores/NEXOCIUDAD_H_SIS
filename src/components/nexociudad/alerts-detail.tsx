import { BadgeCheck, ExternalLink, FileText, Phone, Siren } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import {
  ALERT_NOTICE,
  alertEnd,
  alertIssued,
  alertPhones,
  alertTone,
  alertTypes,
  DANGER_NOTICE,
  isOpenAlert,
  NO_ALERT_POINT,
  type AlertItem,
} from "@/lib/alerts";
import { formatMoment } from "@/lib/calendar";
import { AlertPlate, AlertStatus } from "./alerts-page";
import { AlertMark } from "./map-kind";
import { MapView } from "./map-view";

/** Ficha de una alerta: primero qué hacer y a quién llamar; después, los datos. */
export function AlertDetails({ item }: { item: AlertItem }) {
  const now = useNow();
  const { alert } = item;
  const live = isOpenAlert(item, now);
  const all: [string, string | null][] = [
    ["Tipo", alertTypes[alert.type] ?? null],
    ["Institución responsable", alert.institution],
    ["Zona afectada", alert.area],
    ["Sustento del nivel", alert.basis],
    ["Emitida", alertIssued(item)],
    ["Empieza", alert.startsAt && formatMoment(alert.startsAt)],
    [alert.closedAt ? "Cierre" : "Termina", alertEnd(item)],
    ["Última verificación", alert.checkedAt && formatMoment(alert.checkedAt)],
  ];
  return (
    <>
      <div className="nc-road-top nc-alert-top-line" data-alert-level={alert.level}>
        <AlertPlate item={item} />
        <AlertStatus item={item} now={now} />
      </div>
      {live && (
        <section className="nc-alert-danger" aria-label="Si estás en peligro">
          <Siren aria-hidden="true" />
          <p>{DANGER_NOTICE}</p>
          <ul>
            {alertPhones(alert.type).map(({ number, name }) => (
              <li key={number}>
                <a href={`tel:${number}`}>
                  <Phone aria-hidden="true" />
                  <strong>{number}</strong>
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {alert.advice && (
        <>
          <h2>Qué recomienda la entidad</h2>
          <p>{alert.advice}</p>
        </>
      )}
      <h2>Datos del aviso</h2>
      <dl className="nc-tour-practical">
        {all.map(
          ([label, value]) =>
            value && (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
      </dl>
      {item.source.url && (
        <div className="nc-tramite-actions">
          <Button asChild>
            <a href={item.source.url} target="_blank" rel="noreferrer">
              <BadgeCheck aria-hidden="true" />
              Ver fuente oficial
              <span className="sr-only"> (en otra pestaña)</span>
            </a>
          </Button>
        </div>
      )}
      {alert.documents.length > 0 && (
        <>
          <h2>Documentos públicos</h2>
          <ul className="nc-work-docs">
            {alert.documents.map(({ title, url }) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noreferrer">
                  <FileText aria-hidden="true" />
                  {title}
                  <ExternalLink aria-hidden="true" />
                  <span className="sr-only"> (en otra pestaña)</span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      <h2>Ubicación</h2>
      {item.point ? (
        <div className="nc-tour-map">
          <MapView
            points={[
              {
                key: item.ref,
                kind: "alert",
                title: item.title,
                point: item.point,
                label: item.kind,
                mark: <AlertMark type={alert.type} tone={alertTone(alert)} />,
              },
            ]}
            routes={[]}
            selected={null}
            focus={{ point: item.point, zoom: 15 }}
            onSelect={() => undefined}
          />
        </div>
      ) : (
        <p className="nc-tour-small">{NO_ALERT_POINT}. Guíate por la zona que indica la entidad.</p>
      )}
      <p className="nc-tour-notice">
        <Siren aria-hidden="true" />
        <span>{ALERT_NOTICE}</span>
      </p>
    </>
  );
}
