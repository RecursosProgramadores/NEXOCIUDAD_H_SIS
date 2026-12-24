import { ExternalLink, Info, MapPinOff, Phone } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/calendar";
import type { CityItem, FacilityInfo } from "@/lib/city-content";
import { ASK_INSTITUTION } from "@/lib/health";
import { MapView } from "./map-view";

/** Lo que Salud añade a la ficha de un establecimiento o de una campaña. */
export function HealthDetails({ item }: { item: CityItem }) {
  return (
    <>
      {item.facility && <FacilityDetails item={item} facility={item.facility} />}
      <p className="nc-tour-notice">
        <Info aria-hidden="true" />
        Esta información puede cambiar. Confírmala con la institución responsable antes de ir.
        NexoCiudad no atiende emergencias: llama al 106 o al 116.
      </p>
    </>
  );
}

function FacilityDetails({ item, facility }: { item: CityItem; facility: FacilityInfo }) {
  const facts = [
    ["Institución", facility.operator],
    ["Categoría", facility.category],
    ["Horario registrado", facility.hours && hoursText(facility.hours)],
    ["Servicios generales", facility.services.join(", ")],
    ["Teléfono", facility.phone],
  ] as const;
  return (
    <>
      <h2>Antes de ir</h2>
      <dl className="nc-tour-practical">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value || ASK_INSTITUTION}</dd>
          </div>
        ))}
      </dl>
      {facility.phone && (
        <Button asChild>
          <a href={facility.phoneHref} aria-label={`Llamar a ${item.title}: ${facility.phone}`}>
            <Phone aria-hidden="true" />
            Llamar
          </a>
        </Button>
      )}
      {facility.officialUrl && (
        <p>
          <a href={facility.officialUrl} target="_blank" rel="noreferrer">
            Página oficial <ExternalLink aria-hidden="true" size={14} />
            <span className="sr-only"> (en otra pestaña)</span>
          </a>
        </p>
      )}
      <h2 id="mapa">Mapa</h2>
      {item.point ? (
        <div className="nc-tour-map">
          <MapView
            points={[{ key: item.ref, kind: "health", title: item.title, point: item.point }]}
            selected={null}
            focus={{ point: item.point, zoom: 15 }}
            onSelect={() => undefined}
          />
        </div>
      ) : (
        <p className="nc-tour-notice">
          <MapPinOff aria-hidden="true" />
          Ubicación por confirmar: el punto del registro oficial no es fiable.
        </p>
      )}
      {facility.verifiedOn && (
        <p className="nc-tour-small">Ficha comprobada el {formatDay(facility.verifiedOn)}.</p>
      )}
    </>
  );
}

/** El registro oficial trae las horas, pero no los días. */
export const hoursText = (hours: string) =>
  /^\d\d:\d\d a \d\d:\d\d$/.test(hours) ? `${hours} (confirma los días)` : hours;
