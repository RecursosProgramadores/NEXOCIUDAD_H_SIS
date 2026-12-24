import { Info, MapPinOff, Navigation } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/calendar";
import type { BusinessInfo, CityItem } from "@/lib/city-content";
import { businessModes, socialName, whatsappUrl, type Promotion } from "@/lib/commerce";
import { directionsUrl, LOCATION_PENDING } from "@/lib/procedures";
import { SponsorTag, WhatsappButton } from "./commerce-page";
import { MapView } from "./map-view";
import { ReportButton } from "./procedures-detail";
import { CallButton } from "./procedures-page";

const NewTab = () => <span className="sr-only"> (en otra pestaña)</span>;

export function BusinessDetails({
  item,
  business,
  promotion,
}: {
  item: CityItem;
  business: BusinessInfo;
  /** Solo si está vigente. */
  promotion: Promotion | null;
}) {
  const link = (url: string, text: string) => (
    <a href={url} target="_blank" rel="nofollow noreferrer">
      {text}
      <NewTab />
    </a>
  );
  const rows: [string, React.ReactNode][] = [
    ["Dirección", business.address],
    ["Horario", business.hours],
    ["Teléfono", business.phone && <a href={business.phoneHref}>{business.phone}</a>],
    ["WhatsApp", business.whatsapp && link(whatsappUrl(business.whatsapp), business.whatsapp)],
    ["Atención", businessModes[business.mode]],
    ["Red social", business.socialUrl && link(business.socialUrl, socialName(business.socialUrl))],
    ["Página web", business.website && link(business.website, new URL(business.website).hostname)],
  ];
  return (
    <>
      {promotion && (
        <div className="nc-biz-promo">
          <SponsorTag label={promotion.label} />
          {promotion.offer && <strong>{promotion.offer}</strong>}
          {promotion.details && <p>{promotion.details}</p>}
          <p>
            Vigente hasta el {formatDay(promotion.endsOn)}. El negocio paga este espacio: no es una
            recomendación de NexoCiudad.
          </p>
        </div>
      )}
      <div className="nc-tramite-actions">
        {/* Los botones grandes son del perfil destacado; el básico tiene los mismos enlaces abajo. */}
        {promotion && <CallButton item={item} />}
        {promotion && <WhatsappButton item={item} />}
        {item.point && (
          <Button asChild variant="outline">
            <a href={directionsUrl(item.point)} target="_blank" rel="noreferrer">
              <Navigation aria-hidden="true" />
              Cómo llegar
              <NewTab />
            </a>
          </Button>
        )}
        <ReportButton item={item} />
      </div>
      <dl className="nc-tour-practical">
        {rows
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
      {item.point ? (
        <>
          <h2>Ubicación</h2>
          <div className="nc-tour-map">
            <MapView
              points={[
                {
                  key: item.ref,
                  kind: "business",
                  title: item.title,
                  point: item.point,
                  business: business.type,
                },
              ]}
              selected={null}
              focus={{ point: item.point, zoom: 16 }}
              onSelect={() => undefined}
            />
          </div>
          <p className="nc-tour-small">
            «Cómo llegar» abre la ruta en Google Maps. Solo se envía el destino.
          </p>
        </>
      ) : (
        business.mode === "local" && (
          <p className="nc-tour-notice">
            <MapPinOff aria-hidden="true" />
            {LOCATION_PENDING}. Usa la dirección o pregunta al negocio.
          </p>
        )
      )}
      <p className="nc-tour-notice">
        <Info aria-hidden="true" />
        <span>
          {business.verifiedOn && `Datos comprobados el ${formatDay(business.verifiedOn)}. `}
          Precios y horarios pueden cambiar: confírmalos con el negocio.
        </span>
      </p>
    </>
  );
}
