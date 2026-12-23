import { Link } from "@tanstack/react-router";
import {
  ExternalLink,
  Flag,
  Info,
  ListChecks,
  MapPin,
  MapPinOff,
  Navigation,
  Phone,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/calendar";
import type { CityItem, InstitutionInfo, ProcedureInfo } from "@/lib/city-content";
import {
  directionsUrl,
  LOCATION_PENDING,
  modalityNames,
  NOT_STATED,
  proceduresOf,
  splitDirectory,
} from "@/lib/procedures";
import { MapView } from "./map-view";
import { ItemLink, useCityContent } from "./shared";

const NewTab = () => <span className="sr-only"> (en otra pestaña)</span>;

export function ReportButton({ item }: { item: CityItem }) {
  return (
    <Button asChild variant="ghost">
      <Link
        to="/reportar"
        search={{
          tipo: "correccion",
          ambito: item.business ? "comercio" : "tramites",
          contenido: `/${item.type === "place" ? "lugar" : "servicio"}/${item.ref}`,
          referencia: item.title,
          distrito:
            item.institution?.districtSlug ??
            item.business?.districtSlug ??
            item.procedure?.institution?.districtSlug ??
            undefined,
        }}
      >
        <Flag aria-hidden="true" />
        Reportar información incorrecta
      </Link>
    </Button>
  );
}

function Facts({ rows }: { rows: (readonly [string, React.ReactNode])[] }) {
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

function Location({ item, title, type }: { item: CityItem; title: string; type?: string }) {
  return (
    <>
      <h2 id="mapa">Ubicación</h2>
      {item.point ? (
        <>
          <div className="nc-tour-map">
            <MapView
              points={[
                { key: item.ref, kind: "institution", title, point: item.point, institution: type },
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
        <p className="nc-tour-notice">
          <MapPinOff aria-hidden="true" />
          {LOCATION_PENDING}. Usa la dirección o pregunta a la institución.
        </p>
      )}
    </>
  );
}

export function InstitutionDetails({
  item,
  institution,
}: {
  item: CityItem;
  institution: InstitutionInfo;
}) {
  const { data = [] } = useCityContent();
  const own = proceduresOf(splitDirectory(data).procedures, item.ref);
  return (
    <>
      <div className="nc-tramite-actions">
        <Button asChild>
          <a href="#tramites">
            <ListChecks aria-hidden="true" />
            Ver trámites
          </a>
        </Button>
        <Button asChild variant="outline">
          <a href="#mapa">
            <MapPin aria-hidden="true" />
            Ver ubicación
          </a>
        </Button>
        {item.point && (
          <Button asChild variant="outline">
            <a href={directionsUrl(item.point)} target="_blank" rel="noreferrer">
              <Navigation aria-hidden="true" />
              Cómo llegar
              <NewTab />
            </a>
          </Button>
        )}
        {institution.phone && (
          <Button asChild variant="outline">
            <a
              href={institution.phoneHref}
              aria-label={`Llamar a ${item.title}: ${institution.phone}`}
            >
              <Phone aria-hidden="true" />
              Llamar
            </a>
          </Button>
        )}
        {institution.officialUrl && (
          <Button asChild variant="outline">
            <a href={institution.officialUrl} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden="true" />
              Visitar sitio oficial
              <NewTab />
            </a>
          </Button>
        )}
        <ReportButton item={item} />
      </div>
      <Facts
        rows={[
          ["Dirección", institution.address],
          ["Horario", institution.hours],
          ["Teléfono", institution.phone],
          [
            "Correo",
            institution.email && <a href={`mailto:${institution.email}`}>{institution.email}</a>,
          ],
          ...(institution.responsible
            ? [["Institución responsable", institution.responsible] as const]
            : []),
          ...(institution.services.length
            ? [["Servicios", institution.services.join(", ")] as const]
            : []),
        ]}
      />
      <h2 id="tramites">Trámites</h2>
      {own.length ? (
        <ul className="nc-tramite-links">
          {own.map((other) => (
            <li key={other.ref}>
              <ItemLink item={other} className="">
                {other.title}
              </ItemLink>
              <p>{other.summary}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="nc-tour-notice">
          <Info aria-hidden="true" />
          Todavía no publicamos trámites de esta institución. Consulta su sitio oficial.
        </p>
      )}
      <Location item={item} title={item.title} type={institution.type} />
      <Notice verifiedOn={institution.verifiedOn} />
    </>
  );
}

export function ProcedureDetails({
  item,
  procedure,
}: {
  item: CityItem;
  procedure: ProcedureInfo;
}) {
  const { institution } = procedure;
  return (
    <>
      <div className="nc-tramite-actions">
        {procedure.officialUrl && (
          <Button asChild>
            <a href={procedure.officialUrl} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden="true" />
              Ir a la página oficial
              <NewTab />
            </a>
          </Button>
        )}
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
      <Facts
        rows={[
          [
            "Institución",
            institution && (
              <Link to="/lugar/$slug" params={{ slug: institution.slug }}>
                {institution.name}
              </Link>
            ),
          ],
          ["Quién puede solicitarlo", procedure.audience],
          ["Modalidad", procedure.modality && modalityNames[procedure.modality]],
          ["Costo", procedure.cost],
          ["Tiempo", procedure.duration],
        ]}
      />
      <h2>Requisitos y documentos</h2>
      {procedure.requirements.length ? (
        <ul className="nc-tramite-list">
          {procedure.requirements.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      ) : (
        <p>{NOT_STATED}</p>
      )}
      <h2>Pasos</h2>
      {procedure.steps.length ? (
        <ol className="nc-tramite-list">
          {procedure.steps.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ol>
      ) : (
        <p>{NOT_STATED}</p>
      )}
      {institution && (
        <>
          <Location item={item} title={institution.name} />
          <p className="nc-tour-small">
            {[institution.name, institution.address, institution.district]
              .filter(Boolean)
              .join(", ")}
          </p>
        </>
      )}
      <Notice verifiedOn={procedure.verifiedOn} />
    </>
  );
}

function Notice({ verifiedOn }: { verifiedOn: string | null }) {
  return (
    <p className="nc-tour-notice">
      <Info aria-hidden="true" />
      <span>
        {verifiedOn && `Verificado en la fuente oficial el ${formatDay(verifiedOn)}. `}
        Puede cambiar: confírmalo con la institución antes de ir o pagar. NexoCiudad informa y
        orienta; no recibe documentos, pagos ni solicitudes oficiales.
      </span>
    </p>
  );
}
