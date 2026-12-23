import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeCheck,
  ExternalLink,
  Info,
  MapPin,
  MapPinOff,
  Search,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useNow } from "@/hooks/use-now";
import { formatDay, formatMoment } from "@/lib/calendar";
import { itemKey, type CityItem, type LoadedContent } from "@/lib/city-content";
import { districtCenters } from "@/lib/map-config";
import { LOCATION_PENDING } from "@/lib/procedures";
import { emergencyNumbers } from "@/lib/security";
import {
  ago,
  districtSlug,
  incidentTypes,
  matchesPlace,
  matchesRoad,
  officialLinks,
  PENDING_REPORT,
  roadCode,
  roadScopes,
  roadStates,
  roadTone,
  splitTraffic,
  trafficGuides,
  trustLabel,
  zoneLabel,
  type Incident,
  type RoadScope,
  type RoadTone,
  type Terminal,
  type TrafficFilters,
  type TransitRoute,
} from "@/lib/traffic";
import { Select } from "./filters";
import { KindLabel, KindMark, RoadLabel, RoadMark, TerminalLabel, TerminalMark } from "./map-kind";
import { MapView, type MapPoint } from "./map-view";
import { CallButton, DirectionsButton, PopupCard, useMapCard } from "./procedures-page";
import { EmergencyPanel, Guide } from "./security-page";
import {
  ContentStatus,
  EmptyState,
  ItemLink,
  PageTitle,
  PostCard,
  SectionHeading,
  useCatalogs,
  useCityContent,
} from "./shared";

const PAGE = 6;
const NOT_STATED = "La fuente no lo indica";
const roadNumbers = ["110", "105", "116"].flatMap((number) =>
  emergencyNumbers.filter((item) => item.number === number),
);
const reportTopics = [
  { tema: "calle-cerrada", type: "cierre", label: "Calle cerrada" },
  { tema: "via-restringida", type: "restriccion", label: "Paso restringido" },
  { tema: "accidente-transito", type: "accidente", label: "Accidente" },
  { tema: "congestion", type: "congestion", label: "Congestión" },
  { tema: "obras", type: "obra", label: "Obra en la vía" },
  { tema: "transito", type: "estado-via", label: "Otro problema" },
];
const legend: [RoadTone, string, string][] = [
  ["closed", "cierre", "Interrumpida"],
  ["limited", "restriccion", "Restringida"],
  ["open", "estado-via", "Transitable"],
  ["works", "obra", "Obra"],
];

/** Hora relativa: el servidor y el navegador pueden diferir en segundos. */
export function Updated({ item, now }: { item: CityItem; now: number }) {
  const moment = item.changedAt ?? item.date;
  return (
    <time dateTime={moment} title={formatMoment(moment)} suppressHydrationWarning>
      Actualizado {ago(moment, now)}
    </time>
  );
}

export function RoadStatePlate({ item }: { item: Incident }) {
  const { traffic } = item;
  return (
    <span className={`nc-road-plate is-${roadTone(traffic)}`}>
      <RoadMark type={traffic.type} tone={roadTone(traffic)} />
      {roadStates[traffic.state ?? "normal"]}
    </span>
  );
}

export function TrafficPage({
  initial,
  filters,
  onChange,
}: {
  initial?: LoadedContent;
  filters: TrafficFilters;
  onChange: (filters: TrafficFilters) => void;
}) {
  const [query, setQuery] = useState("");
  const content = useCityContent(initial);
  const now = useNow();
  const { districts } = useCatalogs();
  const all = useMemo(() => splitTraffic(content.data ?? [], now), [content.data, now]);

  // Los distritos con cobertura y los de cualquier vía publicada, sin repetir.
  const zones = new Map(districts.map(({ slug, name }) => [slug, name]));
  for (const { district } of [...all.roads, ...all.routes, ...all.terminals, ...all.reports])
    if (district) zones.set(districtSlug(district), district);
  const types = Object.keys(incidentTypes).flatMap((type) => {
    const total = all.roads.filter(({ traffic }) => traffic.type === type).length;
    return total ? [{ type, total }] : [];
  });
  // Un valor de la dirección que ya no existe no deja la página vacía.
  const known: TrafficFilters = {
    tema: types.find(({ type }) => type === filters.tema)?.type,
    distrito: filters.distrito && zones.has(filters.distrito) ? filters.distrito : undefined,
    via: filters.via,
  };
  const here = <T extends CityItem>(items: T[]) =>
    items.filter((item) => matchesPlace(item, known, query));
  const roads = here(all.roads).filter((item) => matchesRoad(item, known));
  const reports = known.tema || known.via ? [] : here(all.reports);
  const routes = here(all.routes);
  const terminals = here(all.terminals);
  const filtering = Boolean(known.tema || known.distrito || known.via || query.trim());
  const newest = [...all.roads, ...all.reports].sort(
    (a, b) => Date.parse(b.changedAt ?? b.date) - Date.parse(a.changedAt ?? a.date),
  )[0];
  const town = (content.data ?? []).filter(
    ({ institution }) => institution?.type === "municipalidad" && institution.officialUrl,
  );
  const news = (content.data ?? [])
    .filter((item) => item.category === "transito" && item.news?.isNews)
    .slice(0, 3);
  const filterKey = `${JSON.stringify(known)}${query}`;

  return (
    <div className="nc-page nc-content-page nc-security-page nc-tramites-page nc-traffic-page">
      <PageTitle
        eyebrow="MOVILIDAD · HUÁNUCO"
        title="Tránsito y movilidad"
        description="Información ciudadana sobre movilidad y vías: por dónde se pasa, dónde hay obras y cómo moverte."
      />
      <div className="nc-tramites-hero nc-biz-hero">
        <label className="nc-list-search">
          <Search aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Calle, carretera o destino…"
            aria-label="Buscar una vía o una ruta"
          />
        </label>
        <Select
          label="Distrito"
          all="Todos los distritos"
          value={known.distrito}
          options={[...zones]}
          onChange={(distrito) => onChange({ ...known, distrito })}
        />
        <Select
          label="Ámbito de la vía"
          all="Calles y carreteras"
          value={known.via}
          options={Object.entries(roadScopes)}
          onChange={(via) => onChange({ ...known, via: via as RoadScope | undefined })}
        />
        <p>
          NexoCiudad informa. No reemplaza a la Policía, las municipalidades, el MTC ni la SUTRAN.
          {newest && (
            <>
              {" "}
              <strong>
                <Updated item={newest} now={now} />.
              </strong>
            </>
          )}
        </p>
      </div>
      <ContentStatus content={content} />

      {types.length > 1 && (
        <ul className="nc-biz-types" aria-label="Filtrar por tipo de incidencia">
          {types.map(({ type, total }) => (
            <li key={type}>
              <button
                type="button"
                aria-pressed={known.tema === type}
                onClick={() => onChange({ ...known, tema: known.tema === type ? undefined : type })}
              >
                <RoadMark type={type} tone={type === "obra" ? "works" : "limited"} />
                {incidentTypes[type]}
                <small>
                  {total}
                  <span className="sr-only"> {total === 1 ? "incidencia" : "incidencias"}</span>
                </small>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="nc-results-count" role="status">
        {filtering && `${roads.length} ${roads.length === 1 ? "vía" : "vías"} con estos filtros`}
        {filtering && (
          <Button
            type="button"
            variant="link"
            onClick={() => {
              setQuery("");
              onChange({});
            }}
          >
            Quitar filtros
          </Button>
        )}
      </p>

      {content.data && (
        <section>
          <SectionHeading title="Estado de las vías" />
          {all.roads.length === 0 ? (
            <p className="nc-road-quiet">
              <Info aria-hidden="true" />
              <span>
                <strong>No tenemos incidencias comprobadas ahora.</strong> No significa que todas
                las vías estén libres: antes de viajar, mira las fuentes oficiales de abajo.
              </span>
            </p>
          ) : (
            roads.length === 0 && (
              <EmptyState
                title="Ninguna vía con estos filtros"
                description="Prueba con otra palabra, otro distrito o todas las vías."
              />
            )
          )}
          <Roads
            key={filterKey}
            roads={roads}
            reports={reports}
            terminals={terminals}
            center={districtCenters[zones.get(known.distrito ?? "") ?? ""]}
            now={now}
          />
        </section>
      )}

      <Sources town={town} />

      {content.data && (
        <section>
          <SectionHeading title="Transporte público y terminales" />
          {all.routes.length + all.terminals.length === 0 ? (
            <p className="nc-road-quiet">
              <Info aria-hidden="true" />
              <span>
                <strong>Todavía no publicamos rutas ni terminales.</strong> No encontramos un
                listado oficial completo y no vamos a suponer recorridos, horarios ni tarifas.
              </span>
            </p>
          ) : routes.length + terminals.length === 0 ? (
            <p className="nc-security-quiet">Nada con estos filtros.</p>
          ) : (
            <ul className="nc-road-list">
              {terminals.map((item) => (
                <li key={item.ref}>
                  <TerminalCard item={item} />
                </li>
              ))}
              {routes.map((item) => (
                <li key={item.ref}>
                  <TransitCard item={item} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section>
        <SectionHeading title="Muévete con cuidado" />
        <ul className="nc-security-guides">
          {trafficGuides.map((guide) => (
            <li key={guide.id}>
              <Guide guide={guide} label={guide.audience} />
            </li>
          ))}
        </ul>
        {all.advice.length > 0 && (
          <div className="nc-post-list">
            {all.advice.map((item) => (
              <PostCard key={item.ref} item={item} compact />
            ))}
          </div>
        )}
      </section>

      <section className="nc-road-report" aria-labelledby="nc-avisar">
        <h2 id="nc-avisar">¿Ves un problema en la vía?</h2>
        <p>
          Avísanos en un minuto; la foto es opcional. El equipo lo revisa: no se publica
          automáticamente. Si hay heridos, llama primero al 110 o al 116.
        </p>
        <ul className="nc-biz-types">
          {reportTopics.map(({ tema, type, label }) => (
            <li key={tema}>
              <Link to="/reportar" search={{ tipo: "reporte", tema }}>
                <RoadMark type={type} tone={type === "obra" ? "works" : "limited"} />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <EmergencyPanel numbers={roadNumbers} />

      {news.length > 0 && (
        <section>
          <SectionHeading title="Noticias de tránsito" />
          <div className="nc-post-list">
            {news.map((item) => (
              <PostCard key={item.ref} item={item} compact />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Roads({
  roads,
  reports,
  terminals,
  center,
  now,
}: {
  roads: Incident[];
  reports: CityItem[];
  terminals: Terminal[];
  center: [number, number] | undefined;
  now: number;
}) {
  const { selected, setSelected, box, close, show } = useMapCard();
  const items = useMemo(() => [...roads, ...reports, ...terminals], [roads, reports, terminals]);
  const points = useMemo(
    () =>
      items.flatMap((item): MapPoint[] => {
        if (!item.point) return [];
        const base = { key: itemKey(item), title: item.title, point: item.point };
        if (item.type === "community")
          return [{ ...base, kind: "community", label: "Reporte sin confirmar" }];
        if (item.terminal)
          return [
            {
              ...base,
              kind: "place",
              mark: <TerminalMark kind={item.terminal.kind} />,
              label: item.kind,
            },
          ];
        return item.traffic
          ? [
              {
                ...base,
                kind: "traffic",
                mark: <RoadMark type={item.traffic.type} tone={roadTone(item.traffic)} />,
                label: roadStates[item.traffic.state ?? "normal"],
              },
            ]
          : [];
      }),
    [items],
  );
  const routes = useMemo(
    () =>
      roads.flatMap((item) =>
        item.traffic.route
          ? [
              {
                key: itemKey(item),
                path: item.traffic.route,
                color: lineColors[roadTone(item.traffic)],
              },
            ]
          : [],
      ),
    [roads],
  );
  const chosen = items.find((item) => itemKey(item) === selected && item.point);
  const only = points.length === 1 ? points[0] : undefined;
  const scopes = (Object.keys(roadScopes) as RoadScope[]).flatMap((scope) => {
    const list = roads.filter(({ traffic }) => traffic.scope === scope);
    return list.length ? [{ scope, list }] : [];
  });

  const map = (
    <div className="nc-tramites-map" ref={box}>
      <MapView
        points={points}
        routes={routes}
        selected={selected}
        focus={only ? { point: only.point, zoom: 14 } : center ? { point: center, zoom: 14 } : null}
        onSelect={setSelected}
      >
        {points.length === 0 && (
          <p className="nc-map-empty">
            {roads.length
              ? "La fuente no da el punto exacto. Las vías están en la lista."
              : "Sin puntos comprobados que señalar ahora."}
          </p>
        )}
        {chosen && (
          <PopupCard
            key={selected}
            item={chosen}
            label={
              chosen.traffic ? (
                <RoadLabel traffic={chosen.traffic} />
              ) : chosen.terminal ? (
                <TerminalLabel kind={chosen.terminal.kind} />
              ) : (
                <KindLabel kind="community" />
              )
            }
            rows={
              chosen.terminal
                ? [
                    ["Dirección", chosen.terminal.address],
                    ["Horario", chosen.terminal.hours],
                    ["Fuente", chosen.source.name],
                  ]
                : [
                    [
                      "Estado",
                      chosen.traffic
                        ? roadStates[chosen.traffic.state ?? "normal"]
                        : PENDING_REPORT,
                    ],
                    ...(chosen.traffic
                      ? [["Desvío", chosen.traffic.detour] as [string, string | null]]
                      : []),
                    ["Fuente", chosen.source.name],
                    ["Actualizado", ago(chosen.changedAt ?? chosen.date, now)],
                  ]
            }
            missing={NOT_STATED}
            actions={<CallButton item={chosen} />}
            directions={canDrive(chosen)}
            onClose={close}
          />
        )}
      </MapView>
      <ul className="nc-map-legend" aria-label="Leyenda del mapa">
        {legend.map(([tone, type, label]) => (
          <li key={tone}>
            <RoadMark type={type} tone={tone} />
            {label}
          </li>
        ))}
        <li>
          <TerminalMark kind="terminal" />
          Terminal
        </li>
        <li>
          <TerminalMark kind="paradero" />
          Transporte
        </li>
        <li>
          <KindMark kind="community" />
          Reporte sin confirmar
        </li>
      </ul>
    </div>
  );

  return (
    <>
      {/* Sin puntos, la lista va primero: es lo que dice por dónde se pasa. */}
      {points.length > 0 && map}
      {scopes.map(({ scope, list }) => (
        <RoadGroup key={scope} title={roadScopes[scope]} items={list} now={now} onShow={show} />
      ))}
      {reports.length > 0 && (
        <div className="nc-road-group">
          <h3>Reportes ciudadanos pendientes de confirmación</h3>
          <p className="nc-security-note">
            Los envió un vecino y nadie los ha comprobado en la vía. No son una emergencia
            confirmada.
          </p>
          <ul className="nc-road-list">
            {reports.map((item) => (
              <li key={item.ref}>
                <ReportCard item={item} now={now} onShow={() => show(itemKey(item))} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {points.length === 0 && <div className="nc-road-group">{map}</div>}
    </>
  );
}

const lineColors: Record<RoadTone, string> = {
  closed: "#B42318",
  limited: "#F4B400",
  open: "#18794E",
  works: "#1D5FBF",
};

/** Una ruta hasta un tramo cerrado no ayuda; hasta un desvío o un terminal, sí. */
export const canDrive = ({ point, traffic, terminal }: CityItem) =>
  point !== null &&
  (terminal !== undefined ||
    (traffic !== undefined &&
      ["desvio", "ruta-alterna"].includes(traffic.type) &&
      traffic.state !== "interrumpida"));

function RoadGroup({
  title,
  items,
  now,
  onShow,
}: {
  title: string;
  items: Incident[];
  now: number;
  onShow: (key: string) => void;
}) {
  const [all, setAll] = useState(false);
  return (
    <div className="nc-road-group">
      <h3>{title}</h3>
      <ul className="nc-road-list">
        {(all ? items : items.slice(0, PAGE)).map((item) => (
          <li key={item.ref}>
            <RoadCard item={item} now={now} onShow={() => onShow(itemKey(item))} />
          </li>
        ))}
      </ul>
      {!all && items.length > PAGE && (
        <Button type="button" variant="outline" onClick={() => setAll(true)}>
          Ver las {items.length} vías
        </Button>
      )}
    </div>
  );
}

function SourceLine({ item }: { item: CityItem }) {
  return (
    <p className="nc-road-source">
      <BadgeCheck aria-hidden="true" />
      <span>
        {trustLabel(item)}
        {item.source.url && (
          <>
            {" · "}
            <a href={item.source.url} target="_blank" rel="noreferrer">
              {item.source.name}
              <span className="sr-only"> (en otra pestaña)</span>
            </a>
          </>
        )}
      </span>
    </p>
  );
}

function ShowButton({ item, onShow }: { item: CityItem; onShow: () => void }) {
  return item.point ? (
    <Button
      type="button"
      variant="ghost"
      aria-label={`Ver en el mapa: ${item.title}`}
      onClick={onShow}
    >
      <MapPin aria-hidden="true" />
      Ver en mapa
    </Button>
  ) : (
    <span className="nc-map-unplaced">
      <MapPinOff aria-hidden="true" />
      {LOCATION_PENDING}
    </span>
  );
}

function RoadCard({ item, now, onShow }: { item: Incident; now: number; onShow: () => void }) {
  const { traffic } = item;
  const code = roadCode(traffic.road);
  const planned = traffic.startsAt !== null && Date.parse(traffic.startsAt) > now;
  const rows: [string, string | null][] = [
    ["Vía", traffic.road],
    ["Distrito", zoneLabel(item)],
    ["Causa", traffic.cause],
    [planned ? "Empieza" : "Desde", traffic.startsAt && formatMoment(traffic.startsAt)],
    ["Vigente hasta", item.until && formatMoment(item.until)],
  ];
  return (
    <article className="nc-road-card">
      <div className="nc-road-top">
        <RoadStatePlate item={item} />
        {code && (
          <span className="nc-road-code">
            <span className="sr-only">Ruta </span>
            {code}
          </span>
        )}
      </div>
      <p className="nc-road-kind">
        {item.kind}
        {planned && " · Programado"}
      </p>
      <h4>
        <ItemLink item={item} className="">
          {item.title}
        </ItemLink>
      </h4>
      <p>{item.summary}</p>
      {traffic.detour && (
        <p className="nc-road-detour">
          <strong>Por dónde ir:</strong> {traffic.detour}
        </p>
      )}
      <dl>
        {rows
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
      <SourceLine item={item} />
      <div className="nc-tramite-actions">
        <ShowButton item={item} onShow={onShow} />
        {canDrive(item) && <DirectionsButton item={item} />}
      </div>
      <small>
        <Updated item={item} now={now} />
        {traffic.verifiedOn && ` · Fuente revisada el ${formatDay(traffic.verifiedOn)}`}
      </small>
    </article>
  );
}

function ReportCard({ item, now, onShow }: { item: CityItem; now: number; onShow: () => void }) {
  return (
    <article className="nc-road-card is-pending">
      <span className="nc-road-plate is-pending">
        <KindMark kind="community" />
        Pendiente de confirmación
      </span>
      <p className="nc-road-kind">{item.community?.topic}</p>
      <h4>
        <ItemLink item={item} className="">
          {item.title}
        </ItemLink>
      </h4>
      <p>{item.summary}</p>
      <p className="nc-road-source">
        {[item.community?.place, item.district].filter(Boolean).join(" · ")}
      </p>
      <div className="nc-tramite-actions">
        <ShowButton item={item} onShow={onShow} />
      </div>
      <small>
        Reportado por la comunidad · <Updated item={item} now={now} />
      </small>
    </article>
  );
}

function TransitCard({ item }: { item: TransitRoute }) {
  const { transit } = item;
  const rows: [string, string | null][] = [
    ["Empresa", transit.operator],
    ["Paraderos", transit.stops.join(" · ") || null],
    ["Horario", transit.schedule],
    ["Tarifa", transit.fare],
    ["Autorización", transit.authorization],
  ];
  return (
    <article className="nc-road-card">
      <p className="nc-road-kind">{item.kind}</p>
      <h3>
        <ItemLink item={item} className="">
          {item.title}
        </ItemLink>
      </h3>
      <p className="nc-road-trip">
        {transit.origin}
        <ArrowRight aria-hidden="true" />
        <span className="sr-only">hasta</span>
        {transit.destination}
      </p>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value ?? NOT_STATED}</dd>
          </div>
        ))}
      </dl>
      <SourceLine item={item} />
      {transit.verifiedOn && <small>Verificado el {formatDay(transit.verifiedOn)}</small>}
    </article>
  );
}

function TerminalCard({ item }: { item: Terminal }) {
  const { terminal } = item;
  return (
    <article className="nc-road-card">
      <TerminalLabel kind={terminal.kind} />
      <h3>
        <ItemLink item={item} className="">
          {item.title}
        </ItemLink>
      </h3>
      <dl>
        <div>
          <dt>Dirección</dt>
          <dd>{[terminal.address, item.district].filter(Boolean).join(", ")}</dd>
        </div>
        <div>
          <dt>Horario</dt>
          <dd>{terminal.hours ?? NOT_STATED}</dd>
        </div>
      </dl>
      <SourceLine item={item} />
      <div className="nc-tramite-actions">
        <DirectionsButton item={item} />
        <CallButton item={item} />
        {!item.point && (
          <span className="nc-map-unplaced">
            <MapPinOff aria-hidden="true" />
            {LOCATION_PENDING}
          </span>
        )}
      </div>
      {terminal.verifiedOn && <small>Verificado el {formatDay(terminal.verifiedOn)}</small>}
    </article>
  );
}

/** Dónde confirmar, separado por quién administra cada vía. */
function Sources({ town }: { town: CityItem[] }) {
  return (
    <section>
      <SectionHeading title="Confirma antes de salir" />
      <div className="nc-road-sources">
        {town.length > 0 && (
          <div>
            <h3>{roadScopes.urbana}</h3>
            <ul>
              {town.map((item) => (
                <li key={item.ref}>
                  <ItemLink item={item} className="">
                    <strong>{item.title}</strong>
                    <span>Teléfono, dirección y página oficial</span>
                  </ItemLink>
                </li>
              ))}
            </ul>
          </div>
        )}
        {(["departamental", "nacional"] as const).map((scope) => (
          <div key={scope}>
            <h3>{roadScopes[scope]}</h3>
            <ul>
              {officialLinks
                .filter((link) => link.scope === scope)
                .map((link) => (
                  <li key={link.url}>
                    <a href={link.url} target="_blank" rel="noreferrer">
                      <strong>
                        {link.name}
                        <ExternalLink aria-hidden="true" />
                        <span className="sr-only"> (en otra pestaña)</span>
                      </strong>
                      <span>{link.use}</span>
                    </a>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
