import { Info } from "lucide-react";

import { useNow } from "@/hooks/use-now";
import { formatDay, formatMoment } from "@/lib/calendar";
import type { CityItem } from "@/lib/city-content";
import { LOCATION_PENDING } from "@/lib/procedures";
import { roadTone, trustLabel, type Incident } from "@/lib/traffic";
import { RoadMark, TerminalMark } from "./map-kind";
import { MapView } from "./map-view";
import { CallButton, DirectionsButton } from "./procedures-page";
import { canDrive, RoadStatePlate, Updated } from "./traffic-page";

const NOT_STATED = "La fuente no lo indica";

function Rows({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="nc-tour-practical">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || NOT_STATED}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Ficha de una incidencia, una ruta de transporte o un terminal. */
export function MobilityDetails({ item }: { item: CityItem }) {
  const now = useNow();
  const { traffic, transit, terminal } = item;
  return (
    <>
      {traffic?.state && (
        <div className="nc-road-top">
          <RoadStatePlate item={item as Incident} />
        </div>
      )}
      {traffic?.detour && (
        <p className="nc-road-detour">
          <strong>Por dónde ir:</strong> {traffic.detour}
        </p>
      )}
      <div className="nc-tramite-actions">
        {canDrive(item) && <DirectionsButton item={item} />}
        <CallButton item={item} />
      </div>
      {traffic && (
        <Rows
          rows={[
            ...(traffic.road ? [["Vía", traffic.road] as [string, string]] : []),
            ...(traffic.cause ? [["Causa", traffic.cause] as [string, string]] : []),
            ...(traffic.startsAt && item.type !== "closure"
              ? [["Desde", formatMoment(traffic.startsAt)] as [string, string]]
              : []),
            ...(item.until && item.type !== "closure"
              ? [["Vigente hasta", formatMoment(item.until)] as [string, string]]
              : []),
            ["Verificación", trustLabel(item)],
            ...(traffic.verifiedOn
              ? [["Fuente revisada", formatDay(traffic.verifiedOn)] as [string, string]]
              : []),
            ["Última actualización", <Updated key="hora" item={item} now={now} />],
          ]}
        />
      )}
      {transit && (
        <Rows
          rows={[
            ["Empresa o asociación", transit.operator],
            ["Sale de", transit.origin],
            ["Llega a", transit.destination],
            ["Paraderos conocidos", transit.stops.join(" · ")],
            ["Horario", transit.schedule],
            ["Tarifa", transit.fare],
            ["Autorización", transit.authorization],
            ["Verificado", transit.verifiedOn && formatDay(transit.verifiedOn)],
          ]}
        />
      )}
      {terminal && (
        <Rows
          rows={[
            ["Dirección", terminal.address],
            ["Horario", terminal.hours],
            ["Teléfono", terminal.phone],
            ["Administra", terminal.operator],
            ["Verificado", terminal.verifiedOn && formatDay(terminal.verifiedOn)],
          ]}
        />
      )}
      {(traffic?.road || terminal) &&
        (item.point ? (
          <>
            <h2>Ubicación</h2>
            <div className="nc-tour-map">
              <MapView
                points={[
                  {
                    key: item.ref,
                    kind: "traffic",
                    title: item.title,
                    point: item.point,
                    label: item.kind,
                    mark: traffic ? (
                      <RoadMark type={traffic.type} tone={roadTone(traffic)} />
                    ) : (
                      <TerminalMark kind={terminal!.kind} />
                    ),
                  },
                ]}
                routes={traffic?.route ? [{ key: item.ref, path: traffic.route }] : []}
                selected={null}
                focus={{ point: item.point, zoom: 15 }}
                onSelect={() => undefined}
              />
            </div>
          </>
        ) : (
          <p className="nc-tour-small">{LOCATION_PENDING}: la fuente no da el punto exacto.</p>
        ))}
      <p className="nc-tour-notice">
        <Info aria-hidden="true" />
        <span>
          {traffic
            ? "Puede cambiar en cualquier momento. Obedece siempre la señalización y a la Policía."
            : "Horarios y tarifas pueden cambiar: confírmalos antes de viajar."}
        </span>
      </p>
    </>
  );
}
