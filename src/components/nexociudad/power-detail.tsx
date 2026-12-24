import { BadgeCheck, Info, Megaphone, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { formatMoment } from "@/lib/calendar";
import { sourceLabel } from "@/lib/city-content";
import {
  isIncident,
  NO_POWER_POINT,
  POWER_WARNING,
  powerPriority,
  powerStateLabel,
  powerZone,
  reportChannel,
  type PowerItem,
} from "@/lib/power";
import { PowerMark } from "./map-kind";
import { MapView } from "./map-view";
import { PowerPlate } from "./power-page";

const NOT_STATED = "La fuente no lo indica";

/** Ficha de un aviso eléctrico: qué pasa, dónde, hasta cuándo y dónde confirmarlo. */
export function PowerDetails({ item }: { item: PowerItem }) {
  const now = useNow();
  const { power } = item;
  const incident = isIncident(item);
  const channel = reportChannel(power.type);
  const rows: [string, string | null][] = [
    ...(incident
      ? ([
          ["Estado", powerStateLabel(item, now)],
          ["Zona afectada", power.area],
          ["Distrito", powerZone(item)],
          ["Empieza", power.startsAt && formatMoment(power.startsAt)],
          ["Restablecimiento estimado", power.restoresAt && formatMoment(power.restoresAt)],
          ["Prioridad", { alta: "Alta", media: "Media", baja: "Baja" }[powerPriority(item, now)]],
        ] as [string, string | null][])
      : power.startsAt
        ? ([["Fecha del comunicado", formatMoment(power.startsAt)]] as [string, string][])
        : []),
    ["Institución responsable", power.institution],
    ["Tipo de fuente", sourceLabel(item)],
    ["Verificado", power.checkedAt && formatMoment(power.checkedAt)],
    ["Última actualización", formatMoment(item.changedAt ?? item.date)],
    ...(item.until ? [["Vigente hasta", formatMoment(item.until)] as [string, string]] : []),
  ];
  return (
    <>
      {incident && (
        <div className="nc-road-top">
          <PowerPlate item={item} now={now} />
        </div>
      )}
      {power.advice && (
        <p className="nc-road-detour">
          <strong>Qué hacer:</strong> {power.advice}
        </p>
      )}
      <p className="nc-power-warning">
        <TriangleAlert aria-hidden="true" />
        <span>{POWER_WARNING}</span>
      </p>
      <div className="nc-tramite-actions">
        {item.source.url && (
          <Button asChild>
            <a href={item.source.url} target="_blank" rel="noreferrer">
              <BadgeCheck aria-hidden="true" />
              Ver comunicado oficial
              <span className="sr-only"> (en otra pestaña)</span>
            </a>
          </Button>
        )}
        <Button asChild variant="outline">
          <a href={channel.url} target="_blank" rel="noreferrer">
            <Megaphone aria-hidden="true" />
            Cómo reportar un problema
            <span className="sr-only"> a {channel.name} (en otra pestaña)</span>
          </a>
        </Button>
      </div>
      <dl className="nc-tour-practical">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value || NOT_STATED}</dd>
          </div>
        ))}
      </dl>
      {incident &&
        (item.point ? (
          <>
            <h2>Ubicación</h2>
            <div className="nc-tour-map">
              <MapView
                points={[
                  {
                    key: item.ref,
                    kind: "power",
                    title: item.title,
                    point: item.point,
                    label: item.kind,
                    mark: <PowerMark type={power.type} />,
                  },
                ]}
                routes={[]}
                selected={null}
                focus={{ point: item.point, zoom: 15 }}
                onSelect={() => undefined}
              />
            </div>
          </>
        ) : (
          <p className="nc-tour-small">{NO_POWER_POINT}</p>
        ))}
      <p className="nc-tour-notice">
        <Info aria-hidden="true" />
        <span>
          NexoCiudad informa a partir del comunicado: no atiende averías ni decide los horarios.
          {incident && " Pueden cambiar: confírmalos en el comunicado."}
        </span>
      </p>
    </>
  );
}
