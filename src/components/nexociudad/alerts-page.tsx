import { useId, useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeCheck,
  ChevronDown,
  CircleCheck,
  CircleX,
  CloudRain,
  ExternalLink,
  Flame,
  Info,
  MapPin,
  MapPinOff,
  Mountain,
  OctagonAlert,
  RadioTower,
  Route,
  Search,
  ShieldAlert,
  ShieldCheck,
  Siren,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";

import cityLarge from "@/assets/portadas/ciudad-1600.webp";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useNow } from "@/hooks/use-now";
import {
  ALERT_NOTICE,
  alertDistrict,
  alertEnd,
  alertIssued,
  alertLevels,
  alertSources,
  alertState,
  alertStateFilters,
  alertStates,
  alertTone,
  alertTypes,
  isAlert,
  isOtherIssue,
  levelRank,
  mainPhones,
  matchesAlert,
  NO_ALERT_POINT,
  splitAlerts,
  type AlertFilters,
  type AlertItem,
  type AlertLevel,
  type AlertTone,
} from "@/lib/alerts";
import { formatMoment } from "@/lib/calendar";
import { filterByDistrict, itemKey, type LoadedContent } from "@/lib/city-content";
import { districtCenters } from "@/lib/map-config";
import { securityGuides } from "@/lib/security";
import { districtSlug } from "@/lib/traffic";
import { AlertIcon, AlertLabel, AlertMark } from "./map-kind";
import { MapView, type MapPoint } from "./map-view";
import { PopupCard, Select, useMapCard } from "./procedures-page";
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
const levelIcons: Record<AlertLevel, LucideIcon> = {
  informativa: Info,
  preventiva: ShieldAlert,
  importante: TriangleAlert,
  alta: OctagonAlert,
  critica: Siren,
};
const legend: [AlertTone, string][] = [
  ["prevent", "Preventiva"],
  ["important", "Importante"],
  ["high", "Alta o crítica"],
  ["info", "Comunicado institucional"],
  ["service", "Servicio público"],
];
const sourceIcons: Record<(typeof alertSources)[number]["icon"], LucideIcon> = {
  rain: CloudRain,
  center: RadioTower,
  shield: ShieldCheck,
  mountain: Mountain,
  road: Route,
  fire: Flame,
};
/** Consejos de riesgos que esta página cubre. */
const guideIds = ["lluvias", "incendios", "vial", "desaparicion"];
const guides = guideIds.flatMap((id) => securityGuides.find((guide) => guide.id === id) ?? []);

/** El nivel, con palabra, icono y una escala de cinco pasos: el color solo acompaña. */
export function AlertPlate({ item }: { item: AlertItem }) {
  const { level } = item.alert;
  const Icon = levelIcons[level];
  const rank = levelRank(level);
  return (
    <span className={`nc-alert-plate is-${alertTone(item.alert)}`}>
      <Icon aria-hidden="true" />
      <span>
        <span className="sr-only">Nivel: </span>
        {alertLevels[level]}
      </span>
      <span className="nc-alert-scale" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((step) => (
          <i key={step} className={step <= rank ? "is-on" : ""} />
        ))}
      </span>
    </span>
  );
}

export function AlertStatus({ item, now }: { item: AlertItem; now: number }) {
  const state = alertState(item, now);
  const Icon =
    state === "resolved"
      ? CircleCheck
      : state === "cancelled" || state === "expired"
        ? CircleX
        : Siren;
  return (
    <span className={`nc-alert-state is-${state}`}>
      <Icon aria-hidden="true" />
      {alertStates[state]}
    </span>
  );
}

export function AlertsPage({
  initial,
  filters,
  onChange,
}: {
  initial?: LoadedContent;
  filters: AlertFilters;
  onChange: (filters: AlertFilters) => void;
}) {
  const [query, setQuery] = useState("");
  const dateId = useId();
  const content = useCityContent(initial);
  const now = useNow();
  const { districts } = useCatalogs();
  const map = useMapCard();
  const alerts = useMemo(() => (content.data ?? []).filter(isAlert), [content.data]);
  const all = splitAlerts(alerts, now);
  // Una alerta que vence con la página abierta deja de contar en el acto.
  const current = [...all.open, ...all.closed];

  const zones = new Map(districts.map(({ slug, name }) => [slug, name]));
  for (const { district } of current) if (district) zones.set(districtSlug(district), district);
  const types = Object.keys(alertTypes).filter((type) =>
    current.some(({ alert }) => alert.type === type),
  );
  const levels = (Object.keys(alertLevels) as AlertLevel[]).filter((level) =>
    current.some(({ alert }) => alert.level === level),
  );
  const institutions = new Map(
    current.flatMap(({ alert }) =>
      alert.institution ? [[districtSlug(alert.institution), alert.institution] as const] : [],
    ),
  );
  // Un valor de la dirección que ya no existe no deja la página vacía.
  const known: AlertFilters = {
    tema: filters.tema && types.includes(filters.tema) ? filters.tema : undefined,
    distrito: filters.distrito && zones.has(filters.distrito) ? filters.distrito : undefined,
    entidad: filters.entidad && institutions.has(filters.entidad) ? filters.entidad : undefined,
    gravedad: filters.gravedad && levels.includes(filters.gravedad) ? filters.gravedad : undefined,
    aviso: filters.aviso,
    fecha: filters.fecha,
  };
  const set = (more: AlertFilters) => onChange({ ...known, ...more });
  const filtering =
    current.length > 0 && (Object.values(known).some(Boolean) || query.trim() !== "");
  const visible = current.filter((item) => matchesAlert(item, known, query, now));
  const here = splitAlerts(visible, now);
  const others = filterByDistrict(content.data ?? [], zones.get(known.distrito ?? "") ?? "Todos")
    .filter(isOtherIssue)
    .slice(0, 4);
  const top = all.open[0];
  const checked = current
    .flatMap(({ alert, changedAt }) => [alert.checkedAt, changedAt])
    .flatMap((moment) => moment ?? [])
    .sort((a, b) => Date.parse(b) - Date.parse(a))[0];
  const show = (item: AlertItem) => map.show(itemKey(item));

  return (
    <div className="nc-page nc-content-page nc-security-page nc-tramites-page nc-power-page nc-works-page nc-alerts-page">
      <PageTitle
        eyebrow="CIUDAD · HUÁNUCO"
        title="Alertas y emergencias"
        description="Avisos oficiales y actualizaciones importantes para proteger a la comunidad de Huánuco."
      />
      <ContentStatus content={content} />

      {content.data && (
        <section
          className={`nc-work-board nc-alert-board${top ? ` is-${alertTone(top.alert)}` : ""}`}
          aria-labelledby="nc-alert-now"
        >
          <img src={cityLarge} alt="" width={1600} height={900} />
          <div>
            <h2 id="nc-alert-now">
              {all.open.length === 0
                ? "No hay alertas oficiales publicadas"
                : all.open.length === 1
                  ? "1 alerta oficial"
                  : `${all.open.length} alertas oficiales`}
            </h2>
            <p>
              {top
                ? "Primero, lo que ya ocurre y tiene mayor nivel según su fuente."
                : "No significa que no haya riesgo: puede haber avisos que aún no revisamos. Compruébalo en las fuentes oficiales."}
            </p>
            <p>
              {checked
                ? `Última actualización: ${formatMoment(checked)}`
                : `Página consultada: ${formatMoment(new Date(content.dataUpdatedAt || now).toISOString())}`}
            </p>
          </div>
          {top ? (
            <ItemLink item={top} className="nc-alert-top">
              <AlertPlate item={top} />
              <strong>{top.title}</strong>
              <span>
                {top.alert.institution} · {alertDistrict(top)}
              </span>
              <ArrowRight aria-hidden="true" />
            </ItemLink>
          ) : (
            <Button asChild variant="outline">
              <a href="#fuentes-oficiales">
                Ver fuentes oficiales
                <ArrowRight aria-hidden="true" />
              </a>
            </Button>
          )}
        </section>
      )}
      <p className="nc-power-warning">
        <TriangleAlert aria-hidden="true" />
        {ALERT_NOTICE}
      </p>

      {current.length > 0 && (
        <>
          <div className="nc-power-filters" role="search" aria-label="Buscar alertas">
            <label className="nc-list-search">
              <Search aria-hidden="true" />
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar…"
                aria-label="Buscar una alerta o una zona"
              />
            </label>
            <Select
              label="Tipo de alerta"
              all="Todos los tipos"
              value={known.tema}
              options={types.map((type) => [type, alertTypes[type]!])}
              onChange={(tema) => set({ tema })}
            />
            <Select
              label="Nivel"
              all="Todos los niveles"
              value={known.gravedad}
              options={levels.map((level) => [level, alertLevels[level]])}
              onChange={(gravedad) => set({ gravedad: gravedad as AlertFilters["gravedad"] })}
            />
            <Select
              label="Distrito"
              all="Todos los distritos"
              value={known.distrito}
              options={[...zones]}
              onChange={(distrito) => set({ distrito })}
            />
          </div>
          <details
            className="nc-edu-more"
            open={Boolean(known.entidad || known.aviso || known.fecha) || undefined}
          >
            <summary>
              Más filtros
              <ChevronDown aria-hidden="true" />
            </summary>
            <div>
              <Select
                label="Institución"
                all="Todas las instituciones"
                value={known.entidad}
                options={[...institutions]}
                onChange={(entidad) => set({ entidad })}
              />
              <Select
                label="Estado"
                all="Todos los estados"
                value={known.aviso}
                options={Object.entries(alertStateFilters).map(([key, { label }]) => [key, label])}
                onChange={(aviso) => set({ aviso: aviso as AlertFilters["aviso"] })}
              />
              <div className="nc-power-date">
                <label htmlFor={dateId}>Fecha</label>
                <input
                  id={dateId}
                  type="date"
                  value={known.fecha ?? ""}
                  onChange={(event) => set({ fecha: event.target.value || undefined })}
                />
              </div>
            </div>
          </details>
          <p className="nc-results-count" role="status">
            {filtering &&
              `${visible.length} ${visible.length === 1 ? "alerta" : "alertas"} con estos filtros`}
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
          {visible.length === 0 && (
            <EmptyState
              title="Ninguna alerta con estos filtros"
              description="Prueba con otra palabra, otro tipo o todos los distritos."
            />
          )}
          <AlertsMap
            map={map}
            items={here.open}
            center={districtCenters[zones.get(known.distrito ?? "") ?? ""]}
            now={now}
          />
        </>
      )}

      {here.open.length > 0 && (
        <section id="activas">
          <SectionHeading title="Alertas activas" />
          <Cards items={here.open} now={now} onShow={show} />
        </section>
      )}

      <EmergencyPanel numbers={mainPhones} />

      {others.length > 0 && (
        <section id="otros-avisos">
          <SectionHeading title="Calles y servicios con avisos vigentes" />
          <div className="nc-post-list">
            {others.map((item) => (
              <PostCard key={itemKey(item)} item={item} compact />
            ))}
          </div>
        </section>
      )}

      <section id="recomendaciones">
        <SectionHeading title="Recomendaciones oficiales" />
        <ul className="nc-security-guides">
          {guides.map((guide) => (
            <li key={guide.id}>
              <Guide guide={guide} />
            </li>
          ))}
        </ul>
        <p className="nc-security-note">
          Redacción de NexoCiudad a partir de la fuente enlazada en cada consejo.
        </p>
      </section>

      {here.closed.length > 0 && (
        <section id="resueltas">
          <SectionHeading title="Alertas resueltas" />
          <Cards items={here.closed} now={now} onShow={show} />
        </section>
      )}

      <section id="fuentes-oficiales">
        <SectionHeading title="Fuentes oficiales" />
        <ul className="nc-alert-sources">
          {alertSources.map(({ name, use, url, icon }) => {
            const Icon = sourceIcons[icon];
            return (
              <li key={name}>
                <a href={url} target="_blank" rel="noreferrer">
                  <Icon aria-hidden="true" />
                  <span>
                    <strong>{name}</strong>
                    {use}
                  </span>
                  <ExternalLink aria-hidden="true" />
                  <span className="sr-only"> (en otra pestaña)</span>
                </a>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="nc-security-report" aria-labelledby="nc-alert-report">
        <TriangleAlert aria-hidden="true" />
        <div>
          <h2 id="nc-alert-report">¿Viste algo que debamos revisar?</h2>
          <p>
            Llega como reporte ciudadano pendiente de verificación. No se publica solo ni avisa a
            los servicios de emergencia, y no podemos prometer una respuesta inmediata.
          </p>
        </div>
        <Button asChild>
          <Link to="/reportar" search={{ tipo: "reporte", tema: "desastres" }}>
            Sugerir una incidencia
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </section>
    </div>
  );
}

function Cards({
  items,
  now,
  onShow,
}: {
  items: AlertItem[];
  now: number;
  onShow: (item: AlertItem) => void;
}) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="nc-alert-list">
        {(all ? items : items.slice(0, PAGE)).map((item) => (
          <li key={itemKey(item)}>
            <AlertCard item={item} now={now} onShow={() => onShow(item)} />
          </li>
        ))}
      </ul>
      {!all && items.length > PAGE && (
        <Button
          type="button"
          variant="outline"
          className="nc-power-more"
          onClick={() => setAll(true)}
        >
          Ver las {items.length}
        </Button>
      )}
    </>
  );
}

function AlertCard({ item, now, onShow }: { item: AlertItem; now: number; onShow: () => void }) {
  const { alert } = item;
  const closed = alert.state !== "active";
  const rows: [string, ReactNode][] = [
    ["Zona", alert.area],
    ["Emitida", alertIssued(item)],
    ["Actualizada", alert.editedAt && formatMoment(alert.editedAt)],
    ["Empieza", alertState(item, now) === "upcoming" && formatMoment(alert.startsAt!)],
    ["Termina", closed ? null : alertEnd(item)],
    ["Cierre", alert.closedAt && formatMoment(alert.closedAt)],
  ];
  return (
    <article className={`nc-alert-card is-${alertTone(alert)}${closed ? " is-closed" : ""}`}>
      <header>
        <AlertIcon type={alert.type} />
        <span>{alertTypes[alert.type] ?? "Alerta"}</span>
        <AlertStatus item={item} now={now} />
      </header>
      <AlertPlate item={item} />
      <h3>
        <ItemLink item={item} className="">
          {item.title}
        </ItemLink>
      </h3>
      <dl>
        {rows.map(
          ([label, value]) =>
            value && (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
      </dl>
      {alert.advice && !closed && (
        <p className="nc-alert-advice">
          <strong>Qué hacer</strong>
          {alert.advice}
        </p>
      )}
      <p className="nc-road-source">
        <BadgeCheck aria-hidden="true" />
        <span>
          {alert.institution ?? item.source.name} · {alertDistrict(item)}
        </span>
      </p>
      <div className="nc-tramite-actions">
        <Button asChild>
          <ItemLink item={item} className="">
            Ver detalle
            <span className="sr-only"> de {item.title}</span>
            <ArrowRight aria-hidden="true" />
          </ItemLink>
        </Button>
        {item.source.url && (
          <Button asChild variant="outline">
            <a href={item.source.url} target="_blank" rel="noreferrer">
              Fuente oficial
              <ExternalLink aria-hidden="true" />
              <span className="sr-only">: {item.title} (en otra pestaña)</span>
            </a>
          </Button>
        )}
        {item.point && !closed && (
          <Button
            type="button"
            variant="ghost"
            aria-label={`Ver en el mapa: ${item.title}`}
            onClick={onShow}
          >
            <MapPin aria-hidden="true" />
            Ver en el mapa
          </Button>
        )}
      </div>
      {!item.point && (
        <span className="nc-map-unplaced">
          <MapPinOff aria-hidden="true" />
          {NO_ALERT_POINT}
        </span>
      )}
    </article>
  );
}

function AlertsMap({
  map: { selected, setSelected, box, close },
  items,
  center,
  now,
}: {
  map: ReturnType<typeof useMapCard>;
  items: AlertItem[];
  center: [number, number] | undefined;
  now: number;
}) {
  const located = items.filter(({ point }) => point);
  if (!located.length) return null;
  const points = located.map((item): MapPoint => ({
    key: itemKey(item),
    kind: "alert",
    title: item.title,
    point: item.point!,
    label: `Nivel ${alertLevels[item.alert.level].toLowerCase()}`,
    mark: <AlertMark type={item.alert.type} tone={alertTone(item.alert)} />,
  }));
  const chosen = located.find((item) => itemKey(item) === selected);
  const unplaced = items.length - located.length;
  return (
    <section aria-label="Mapa de alertas">
      <div className="nc-tramites-map" ref={box}>
        <MapView
          points={points}
          routes={[]}
          selected={selected}
          focus={
            points.length === 1
              ? { point: points[0]!.point, zoom: 15 }
              : center
                ? { point: center, zoom: 14 }
                : null
          }
          onSelect={setSelected}
        >
          {chosen && (
            <PopupCard
              key={selected}
              item={chosen}
              label={<AlertLabel type={chosen.alert.type} tone={alertTone(chosen.alert)} />}
              rows={[
                ["Nivel", alertLevels[chosen.alert.level]],
                ["Estado", alertStates[alertState(chosen, now)]],
                ["Zona", chosen.alert.area],
                ["Termina", alertEnd(chosen)],
              ]}
              missing="La fuente no lo indica"
              actions={
                chosen.source.url && (
                  <Button asChild variant="outline">
                    <a href={chosen.source.url} target="_blank" rel="noreferrer">
                      Fuente oficial
                      <span className="sr-only"> (en otra pestaña)</span>
                    </a>
                  </Button>
                )
              }
              onClose={close}
            />
          )}
        </MapView>
        <ul className="nc-map-legend" aria-label="Leyenda del mapa">
          {legend.map(([tone, label]) => (
            <li key={tone}>
              <AlertMark tone={tone} />
              {label}
            </li>
          ))}
        </ul>
      </div>
      {unplaced > 0 && (
        <p className="nc-security-note nc-tramites-count">
          {unplaced === 1
            ? "1 alerta no está en el mapa: su ubicación no está disponible."
            : `${unplaced} alertas no están en el mapa: su ubicación no está disponible.`}
        </p>
      )}
    </section>
  );
}
