import { BadgeCheck, ExternalLink, FileText, Info } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { formatDay, formatMoment, toLimaDay } from "@/lib/calendar";
import {
  formatSoles,
  NO_WORK_POINT,
  WORK_NOTICE,
  workState,
  workStates,
  type WorkItem,
} from "@/lib/works";
import { WorkMark } from "./map-kind";
import { MapView } from "./map-view";
import { DirectionsButton } from "./procedures-page";
import { WorkPlate, WorkProgress } from "./works-page";

/** Ficha de una obra. Lo que la fuente no dice se nombra una sola vez, al final. */
export function WorkDetails({ item }: { item: WorkItem }) {
  const now = useNow();
  const { work } = item;
  const state = workState(item, now);
  const all: [string, string | null][] = [
    // Si la revisión venció, se dice cuál fue el último estado publicado.
    ...(work.state && state !== work.state
      ? [["Último estado publicado", workStates[work.state]] as [string, string]]
      : []),
    ["Entidad responsable", work.institution],
    ["Unidad ejecutora", work.unit],
    ["Distrito", item.district],
    ["Lugar", work.site],
    ["Calles o zonas afectadas", work.area],
    ["Inicio", work.startsAt && formatDay(toLimaDay(work.startsAt))],
    ["Culminación prevista", work.dueOn && formatDay(work.dueOn)],
    [work.amount?.label ?? "Monto", work.amount && formatSoles(work.amount.value)],
    ["Contratista", work.contractor],
    ["Beneficiarios", work.beneficiaries],
    ["Código Único de Inversión", work.code],
    ["Última verificación", work.checkedAt && formatMoment(work.checkedAt)],
  ];
  const missing = [
    ...all.flatMap(([label, value]) => (value ? [] : [label.toLowerCase()])),
    ...(work.progress ? [] : ["avance"]),
  ];
  return (
    <>
      <div className="nc-road-top">
        <WorkPlate item={item} now={now} />
      </div>
      {work.progress && <WorkProgress progress={work.progress} />}
      <div className="nc-tramite-actions">
        {item.source.url && (
          <Button asChild>
            <a href={item.source.url} target="_blank" rel="noreferrer">
              <BadgeCheck aria-hidden="true" />
              Ver fuente oficial
              <span className="sr-only"> (en otra pestaña)</span>
            </a>
          </Button>
        )}
        <DirectionsButton item={item} />
      </div>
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
      {missing.length > 0 && (
        <p className="nc-tour-small">
          La fuente no informa: {new Intl.ListFormat("es").format(missing)}.
        </p>
      )}
      {work.documents.length > 0 && (
        <>
          <h2>Documentos públicos</h2>
          <ul className="nc-work-docs">
            {work.documents.map(({ title, url }) => (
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
                kind: "work",
                title: item.title,
                point: item.point,
                label: item.kind,
                mark: <WorkMark type={work.type} state={state} />,
              },
            ]}
            routes={[]}
            selected={null}
            focus={{ point: item.point, zoom: 15 }}
            onSelect={() => undefined}
          />
        </div>
      ) : (
        <p className="nc-tour-small">{NO_WORK_POINT}.</p>
      )}
      <p className="nc-tour-notice">
        <Info aria-hidden="true" />
        <span>{WORK_NOTICE}</span>
      </p>
    </>
  );
}
