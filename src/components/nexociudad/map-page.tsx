import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarClock, ExternalLink, MapPin, MapPinOff, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { locationNote } from "@/lib/community";
import { itemKey, steadyOrder, type CityItem, type LoadedContent } from "@/lib/city-content";
import { ALL_DISTRICTS } from "@/lib/district-choice";
import { facilitiesQuery } from "@/lib/health";
import { districtCenters } from "@/lib/map-config";
import {
  filterMapItems,
  isLocated,
  kindNames,
  mapItems,
  mapKind,
  mapKinds,
  stateLabel,
  type MapKind,
} from "@/lib/map-items";
import { roadStates, roadTone, zoneLabel } from "@/lib/traffic";
import { alertLevels, alertTone, isAlert } from "@/lib/alerts";
import { isWork, workState, workStateLabel } from "@/lib/works";
import {
  AlertMark,
  KindLabel,
  KindMark,
  PowerMark,
  RoadMark,
  TerminalMark,
  WorkMark,
} from "./map-kind";
import { MapView } from "./map-view";
import {
  ContentStatus,
  DistrictPicker,
  EmptyState,
  ItemLink,
  PageTitle,
  StatusTag,
  useCatalogs,
  useCityContent,
  useCityDistrict,
} from "./shared";

/** Los centros de salud son cientos: se añaden cuando alguien los pide. */
const allKinds: ReadonlySet<MapKind> = new Set(mapKinds.filter((kind) => kind !== "health"));

export function MapPage({ initial }: { initial?: LoadedContent }) {
  const [kinds, setKinds] = useState(allKinds);
  const [category, setCategory] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [pinned, setPinned] = useState({ key: "", district: "", request: 0 });
  const mapBox = useRef<HTMLDivElement>(null);
  const { district, setDistrict } = useCityDistrict();
  const { categories } = useCatalogs();
  const content = useCityContent(initial);
  const facilities = useQuery(facilitiesQuery);
  const now = useNow();

  const current = useMemo(
    () => mapItems(steadyOrder([...(content.data ?? []), ...(facilities.data ?? [])]), now),
    [content.data, facilities.data, now],
  );
  const visible = useMemo(
    () => filterMapItems(current, { kinds, district, category, activeOnly }, now),
    [current, kinds, district, category, activeOnly, now],
  );
  const located = useMemo(() => visible.filter(isLocated), [visible]);
  const points = useMemo(
    () =>
      located.flatMap((item) => {
        const kind = mapKind(item);
        return kind
          ? [
              {
                key: itemKey(item),
                kind,
                title: item.title,
                point: item.point,
                institution: item.institution?.type,
                business: item.business?.type,
                ...(item.type === "publication" && item.traffic
                  ? {
                      mark: <RoadMark type={item.traffic.type} tone={roadTone(item.traffic)} />,
                      label: roadStates[item.traffic.state ?? "normal"],
                    }
                  : item.power
                    ? { mark: <PowerMark type={item.power.type} />, label: item.kind }
                    : isWork(item)
                      ? {
                          mark: <WorkMark type={item.work.type} state={workState(item, now)} />,
                          label: workStateLabel(item, now),
                        }
                      : isAlert(item)
                        ? {
                            mark: <AlertMark type={item.alert.type} tone={alertTone(item.alert)} />,
                            label: `Nivel ${alertLevels[item.alert.level].toLowerCase()}`,
                          }
                        : item.terminal
                          ? { mark: <TerminalMark kind={item.terminal.kind} />, label: item.kind }
                          : {}),
              },
            ]
          : [];
      }),
    [located, now],
  );
  // Solo el recorrido del elemento elegido, para no llenar el mapa de líneas.
  const routed = located.find((item) => itemKey(item) === selected);
  const chosenRoute = routed?.agenda?.route ?? routed?.traffic?.route;
  const routes = useMemo(
    () => (chosenRoute && selected ? [{ key: selected, path: chosenRoute }] : []),
    [chosenRoute, selected],
  );
  const chosen = located.find((item) => itemKey(item) === selected);
  // Elegir otro distrito deja atrás el elemento señalado desde la lista.
  const target =
    pinned.district === district
      ? located.find((item) => itemKey(item) === pinned.key)?.point
      : undefined;
  const center = districtCenters[district];
  const focus = target
    ? { point: target, zoom: 16, request: pinned.request }
    : center
      ? { point: center, zoom: 15 }
      : null;
  const unlocated = visible.length - located.length;
  const filtered =
    kinds.size !== allKinds.size ||
    kinds.has("health") ||
    district !== ALL_DISTRICTS ||
    category !== "" ||
    activeOnly;

  function toggle(kind: MapKind) {
    const next = new Set(kinds);
    if (!next.delete(kind)) next.add(kind);
    setKinds(next);
  }
  function clear() {
    setKinds(allKinds);
    setCategory("");
    setActiveOnly(false);
    setDistrict(ALL_DISTRICTS);
  }
  function showOnMap(key: string) {
    setSelected(key);
    setPinned({ key, district, request: pinned.request + 1 });
    mapBox.current?.scrollIntoView({ block: "center" });
  }
  function closeCard() {
    const pin = mapBox.current?.querySelector<HTMLElement>(
      `[data-map-key="${CSS.escape(selected ?? "")}"]`,
    );
    setSelected(null);
    pin?.focus({ preventScroll: true });
  }

  return (
    <div className="nc-page nc-content-page nc-map-page">
      <PageTitle
        eyebrow="MAPA · HUÁNUCO"
        title="Huánuco, desde otra perspectiva."
        description="Cierres, estado de vías, alertas, servicios, eventos, lugares y participaciones vecinales, publicados y vigentes."
      />
      <a href="#lista-del-mapa" className="nc-map-to-list">
        Ver lo mismo en una lista <ArrowRight aria-hidden="true" />
      </a>
      <ContentStatus content={content} />
      <section className="nc-map-filters" aria-label="Filtros del mapa y de la lista">
        <fieldset className="nc-map-kinds">
          <legend>Mostrar</legend>
          {mapKinds.map((kind) => (
            <label key={kind} className="nc-map-toggle">
              <input type="checkbox" checked={kinds.has(kind)} onChange={() => toggle(kind)} />
              <KindMark kind={kind} />
              {kindNames[kind].many}
              {(kind === "health" ? facilities.data : content.data) && (
                <span className="nc-map-total">
                  {current.filter((item) => mapKind(item) === kind).length}
                </span>
              )}
            </label>
          ))}
        </fieldset>
        <div className="nc-map-selects">
          <DistrictPicker label="Distrito del mapa" />
          <label className="nc-form-field">
            <span>Categoría</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">Todas las categorías</option>
              {categories.map(({ slug, title }) => (
                <option key={slug} value={slug}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          <label className="nc-map-toggle">
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={(event) => setActiveOnly(event.target.checked)}
            />
            Solo lo activo ahora
          </label>
          {filtered && (
            <Button type="button" variant="ghost" onClick={clear}>
              <X />
              Quitar filtros
            </Button>
          )}
        </div>
      </section>
      <div className="nc-map-layout">
        <div className="nc-map-visual" ref={mapBox}>
          <MapView
            points={points}
            routes={routes}
            selected={selected}
            focus={focus}
            onSelect={setSelected}
          >
            {content.data && !points.length && (
              <p className="nc-map-empty">
                {unlocated
                  ? "Nada de esto tiene ubicación exacta. Está en la lista."
                  : "No hay nada que señalar en el mapa."}
              </p>
            )}
            {chosen && <MapCard key={selected} item={chosen} now={now} onClose={closeCard} />}
          </MapView>
          <ul className="nc-map-legend" aria-label="Leyenda del mapa">
            {mapKinds.map((kind) => (
              <li key={kind}>
                <KindLabel kind={kind} />
              </li>
            ))}
          </ul>
        </div>
        <section
          id="lista-del-mapa"
          className="nc-map-results"
          aria-labelledby="titulo-lista-mapa"
          tabIndex={-1}
        >
          <div className="nc-map-list-head">
            <h2 id="titulo-lista-mapa">Lista</h2>
            {content.data && (
              <p role="status">
                {visible.length} {visible.length === 1 ? "resultado" : "resultados"}
                {unlocated > 0 && `, ${unlocated} sin ubicación`}
              </p>
            )}
          </div>
          {visible.length > 0 && (
            <ul className="nc-map-list">
              {visible.map((item) => (
                <ListRow
                  key={itemKey(item)}
                  item={item}
                  now={now}
                  isSelected={itemKey(item) === selected}
                  onShow={showOnMap}
                />
              ))}
            </ul>
          )}
          {content.data && !visible.length && (
            <EmptyState
              title={
                filtered ? "Nada publicado con estos filtros" : "Todavía no hay nada publicado"
              }
              description="Puede haber situaciones que aún no conocemos. Si ves una, repórtala."
            />
          )}
          <Button asChild variant="outline" className="nc-map-report">
            <Link to="/reportar">
              <MapPin />
              Reportar una incidencia
            </Link>
          </Button>
        </section>
      </div>
    </div>
  );
}

function ListRow({
  item,
  now,
  isSelected,
  onShow,
}: {
  item: CityItem;
  now: number;
  isSelected: boolean;
  onShow: (key: string) => void;
}) {
  const kind = mapKind(item);
  return (
    <li className={`nc-map-row${isSelected ? " is-selected" : ""}`}>
      {kind && <KindMark kind={kind} />}
      <div>
        <ItemLink item={item} className="nc-map-row-title">
          {item.title}
        </ItemLink>
        <p>
          {kind && kindNames[kind].one} ·{" "}
          {item.service?.coverage && !item.district ? item.service.coverage : zoneLabel(item)}
        </p>
        <p>{stateLabel(item, now)}</p>
        {item.point ? (
          <button
            type="button"
            className="nc-map-show"
            aria-label={`Ver en el mapa: ${item.title}`}
            onClick={() => onShow(itemKey(item))}
          >
            <MapPin aria-hidden="true" />
            Ver en el mapa
          </button>
        ) : (
          <p className="nc-map-unplaced">
            <MapPinOff aria-hidden="true" />
            {kind === "community" ? locationNote(item) : "Sin ubicación en el mapa"}
          </p>
        )}
      </div>
    </li>
  );
}

/** Ficha del marcador elegido. Recibe el foco al abrirse; Escape o «Cerrar» lo devuelven. */
function MapCard({ item, now, onClose }: { item: CityItem; now: number; onClose: () => void }) {
  const id = useId();
  const card = useRef<HTMLDivElement>(null);
  const kind = mapKind(item);
  useEffect(() => {
    card.current?.focus({ preventScroll: true });
    card.current?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    <div
      ref={card}
      className="nc-map-card"
      role="dialog"
      aria-labelledby={id}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onClose();
      }}
    >
      <div className="nc-map-card-top">
        {kind && <KindLabel kind={kind} />}
        <Button type="button" variant="ghost" size="icon" aria-label="Cerrar" onClick={onClose}>
          <X />
        </Button>
      </div>
      <h3 id={id}>{item.title}</h3>
      <StatusTag tag={item.tag} />
      <dl>
        <div>
          <dt>Estado</dt>
          <dd>{stateLabel(item, now)}</dd>
        </div>
        <div>
          <dt>Distrito</dt>
          <dd>
            {item.service?.coverage && !item.district ? item.service.coverage : zoneLabel(item)}
          </dd>
        </div>
        <div>
          <dt>Fuente</dt>
          <dd>
            {item.source.url ? (
              <a href={item.source.url} target="_blank" rel="noreferrer">
                {item.source.name}
                <ExternalLink aria-hidden="true" />
                <span className="sr-only"> (se abre en otra pestaña)</span>
              </a>
            ) : (
              item.source.name
            )}
          </dd>
        </div>
        <div>
          <dt>
            <CalendarClock aria-hidden="true" />
            Actualizado
          </dt>
          <dd>{item.updated}</dd>
        </div>
      </dl>
      <ItemLink item={item} className="nc-map-card-link">
        Ver detalle
        <span className="sr-only"> de {item.title}</span>
        <ArrowRight aria-hidden="true" />
      </ItemLink>
    </div>
  );
}
