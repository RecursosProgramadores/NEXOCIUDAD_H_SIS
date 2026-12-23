import { useMemo, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  ChevronDown,
  CircleCheck,
  CircleHelp,
  CirclePause,
  ClipboardList,
  ExternalLink,
  FileSignature,
  HardHat,
  Info,
  MapPin,
  MapPinOff,
  Search,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useNow } from "@/hooks/use-now";
import { formatDay, formatMoment, toLimaDay } from "@/lib/calendar";
import { itemKey, type LoadedContent } from "@/lib/city-content";
import { districtCenters } from "@/lib/map-config";
import { powerPhotos } from "@/lib/power-photos";
import { districtSlug } from "@/lib/traffic";
import {
  isWork,
  matchesWork,
  NO_WORK_POINT,
  splitWorks,
  WORK_NOTICE,
  workLookups,
  workState,
  workStateLabel,
  workStates,
  workTone,
  workTypes,
  workYears,
  workZone,
  type WorkFilters,
  type WorkInfo,
  type WorkItem,
  type WorkState,
  type WorkTone,
} from "@/lib/works";
import { WorkIcon, WorkLabel, WorkMark } from "./map-kind";
import { MapView, type MapPoint } from "./map-view";
import { PhotoCredits } from "./photo-credits";
import { PopupCard, Select, useMapCard } from "./procedures-page";
import {
  ContentStatus,
  EmptyState,
  ItemLink,
  PageTitle,
  SectionHeading,
  useCatalogs,
  useCityContent,
} from "./shared";

const PAGE = 6;
const plates: Record<WorkTone, LucideIcon> = {
  planned: ClipboardList,
  hiring: FileSignature,
  active: HardHat,
  stopped: CirclePause,
  done: CircleCheck,
  unknown: CircleHelp,
};
const legend: [WorkState, string][] = [
  ["expediente", "Planificada o en expediente"],
  ["contratacion", "En contratación"],
  ["ejecucion", "En ejecución"],
  ["paralizada", "Paralizada o suspendida"],
  ["culminada", "Culminada"],
  ["sin-informacion", "Sin confirmar o cancelada"],
];

/** El estado, con icono y palabra: el color solo acompaña. */
export function WorkPlate({ item, now }: { item: WorkItem; now: number }) {
  const tone = workTone(workState(item, now));
  const Icon = plates[tone];
  return (
    <span className={`nc-road-plate nc-power-plate nc-work-plate is-${tone}`}>
      <Icon aria-hidden="true" />
      {workStateLabel(item, now)}
    </span>
  );
}

/** Avance como una cota de plano. Solo se dibuja cuando la entidad publicó el dato. */
export function WorkProgress({ progress }: { progress: NonNullable<WorkInfo["progress"]> }) {
  return (
    <div className="nc-work-progress">
      <p>
        <strong>{progress.value.toLocaleString("es-PE")} %</strong> de avance
        <small>según la entidad, al {formatDay(progress.on)}</small>
      </p>
      <span className="nc-work-ruler" aria-hidden="true">
        <i style={{ width: `${progress.value}%` }} />
      </span>
    </div>
  );
}

export function WorksPage({
  initial,
  filters,
  onChange,
}: {
  initial?: LoadedContent;
  filters: WorkFilters;
  onChange: (filters: WorkFilters) => void;
}) {
  const [query, setQuery] = useState("");
  const content = useCityContent(initial);
  const now = useNow();
  const { districts } = useCatalogs();
  const works = useMemo(() => (content.data ?? []).filter(isWork), [content.data]);
  const map = useMapCard();

  const zones = new Map(districts.map(({ slug, name }) => [slug, name]));
  for (const { district } of works) if (district) zones.set(districtSlug(district), district);
  const types = Object.keys(workTypes).filter((type) =>
    works.some(({ work }) => work.type === type),
  );
  const states = (Object.keys(workStates) as WorkState[]).filter((state) =>
    works.some((item) => workState(item, now) === state),
  );
  const institutions = new Map(
    works.flatMap(({ work }) =>
      work.institution ? [[districtSlug(work.institution), work.institution] as const] : [],
    ),
  );
  const years = workYears(works);
  // Un valor de la dirección que ya no existe no deja la página vacía.
  const known: WorkFilters = {
    tema: filters.tema && types.includes(filters.tema) ? filters.tema : undefined,
    distrito: filters.distrito && zones.has(filters.distrito) ? filters.distrito : undefined,
    entidad: filters.entidad && institutions.has(filters.entidad) ? filters.entidad : undefined,
    etapa: filters.etapa && states.includes(filters.etapa) ? filters.etapa : undefined,
    anio: filters.anio && years.includes(filters.anio) ? filters.anio : undefined,
    punto: filters.punto,
  };
  const set = (more: WorkFilters) => onChange({ ...known, ...more });
  const filtering = Object.values(known).some(Boolean) || query.trim() !== "";
  const visible = works.filter((item) => matchesWork(item, known, query, now));
  const here = splitWorks(visible, now);
  const all = splitWorks(works, now);
  const groups = [
    { id: "ejecucion", title: "Obras en ejecución", items: here.active },
    { id: "paralizadas", title: "Obras paralizadas o suspendidas", items: here.stopped },
    { id: "proximas", title: "Por iniciar", items: here.upcoming },
    { id: "culminadas", title: "Obras culminadas", items: here.done },
    { id: "por-confirmar", title: "Sin confirmar o canceladas", items: here.unknown },
  ];
  const board = [
    { id: "ejecucion", label: "En ejecución", total: all.active.length },
    { id: "paralizadas", label: "Paralizadas", total: all.stopped.length },
    { id: "proximas", label: "Por iniciar", total: all.upcoming.length },
    { id: "culminadas", label: "Culminadas", total: all.done.length },
  ];
  const checked = works
    .flatMap(({ work }) => work.checkedAt ?? [])
    .sort((a, b) => Date.parse(b) - Date.parse(a))[0];

  return (
    <div className="nc-page nc-content-page nc-security-page nc-tramites-page nc-power-page nc-works-page">
      <PageTitle
        eyebrow="CIUDAD · HUÁNUCO"
        title="Obras públicas"
        description="Proyectos, trabajos y mejoras en calles, pistas, veredas, puentes, colegios, centros de salud, parques y espacios públicos de Huánuco."
      />
      <ContentStatus content={content} />

      {content.data && (
        <section className="nc-work-board" aria-labelledby="nc-work-now">
          <img src={powerPhotos.amarilis.url} alt="" width={960} height={600} />
          <div>
            <h2 id="nc-work-now">
              {works.length === 0
                ? "Aún no hay obras publicadas"
                : works.length === 1
                  ? "1 obra con fuente oficial"
                  : `${works.length} obras con fuente oficial`}
            </h2>
            <p>
              {works.length === 0
                ? "Publicaremos cada obra cuando el equipo la compruebe con la entidad responsable."
                : "Las revisamos a mano, una por una. Puede haber obras que aún no estén aquí."}
            </p>
            {checked && <p>Última verificación: {formatMoment(checked)}</p>}
          </div>
          {works.length > 0 && (
            <ul>
              {board.map(({ id, label, total }) => (
                <li key={id}>
                  {total && !filtering ? (
                    <a href={`#${id}`}>
                      <strong>{total}</strong>
                      {label}
                    </a>
                  ) : (
                    <span>
                      <strong>{total}</strong>
                      {label}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {works.length > 0 && (
        <>
          <div className="nc-power-filters" role="search" aria-label="Buscar obras">
            <label className="nc-list-search">
              <Search aria-hidden="true" />
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Obra o calle…"
                aria-label="Buscar una obra, una calle o un código de inversión"
              />
            </label>
            <Select
              label="Distrito"
              all="Todos los distritos"
              value={known.distrito}
              options={[...zones]}
              onChange={(distrito) => set({ distrito })}
            />
            <Select
              label="Tipo de obra"
              all="Todos los tipos"
              value={known.tema}
              options={types.map((type) => [type, workTypes[type]!])}
              onChange={(tema) => set({ tema })}
            />
            <Select
              label="Estado"
              all="Todos los estados"
              value={known.etapa}
              options={states.map((state) => [state, workStates[state]])}
              onChange={(etapa) => set({ etapa: etapa as WorkFilters["etapa"] })}
            />
          </div>
          <details
            className="nc-edu-more"
            open={Boolean(known.entidad || known.anio || known.punto) || undefined}
          >
            <summary>
              Más filtros
              <ChevronDown aria-hidden="true" />
            </summary>
            <div>
              <Select
                label="Entidad responsable"
                all="Todas las entidades"
                value={known.entidad}
                options={[...institutions]}
                onChange={(entidad) => set({ entidad })}
              />
              <Select
                label="Año"
                all="Todos los años"
                value={known.anio?.toString()}
                options={years.map((year) => [String(year), String(year)])}
                onChange={(anio) => set({ anio: anio ? Number(anio) : undefined })}
              />
              <Select
                label="Ubicación"
                all="Con y sin ubicación exacta"
                value={known.punto}
                options={[
                  ["si", "Con ubicación en el mapa"],
                  ["no", "Sin ubicación exacta"],
                ]}
                onChange={(punto) => set({ punto: punto as WorkFilters["punto"] })}
              />
            </div>
          </details>
          <p className="nc-results-count" role="status">
            {filtering &&
              `${visible.length} ${visible.length === 1 ? "obra" : "obras"} con estos filtros`}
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
              title="Ninguna obra con estos filtros"
              description="Prueba con otra palabra, otro tipo o todos los distritos."
            />
          )}
          <WorksMap
            map={map}
            items={visible}
            center={districtCenters[zones.get(known.distrito ?? "") ?? ""]}
            now={now}
          />
        </>
      )}

      {groups.map(
        ({ id, title, items }) =>
          items.length > 0 && (
            <section key={id} id={id}>
              <SectionHeading title={title} />
              <Cards items={items} now={now} onShow={(item) => map.show(itemKey(item))} />
            </section>
          ),
      )}

      {here.streets.length > 0 && (
        <section id="calles">
          <SectionHeading title="Obras que afectan calles" />
          <ul className="nc-work-lines">
            {here.streets.map((item) => (
              <li key={itemKey(item)}>
                <WorkMark type={item.work.type} state={workState(item, now)} />
                <span>
                  <strong>{item.work.area}</strong>
                  <ItemLink item={item} className="">
                    {item.title}
                  </ItemLink>
                </span>
                <small>{workStateLabel(item, now)}</small>
              </li>
            ))}
          </ul>
        </section>
      )}
      {/* Con una sola obra repetiría la tarjeta de arriba. */}
      {here.latest.length > 1 && (
        <section id="novedades">
          <SectionHeading title="Últimas actualizaciones" />
          <ul className="nc-work-lines">
            {here.latest.map((item) => (
              <li key={itemKey(item)}>
                <WorkMark type={item.work.type} state={workState(item, now)} />
                <span>
                  <ItemLink item={item} className="">
                    {item.title}
                  </ItemLink>
                </span>
                <small>{formatDay(toLimaDay(item.changedAt ?? item.date))}</small>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <SectionHeading title="Compruébalo tú" />
        <ul className="nc-edu-links">
          {workLookups.map(({ name, use, url }) => (
            <li key={name}>
              <a href={url} target="_blank" rel="noreferrer">
                <strong>
                  {name}
                  <ExternalLink aria-hidden="true" />
                </strong>
                {use}
                <span className="sr-only"> (en otra pestaña)</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="nc-power-note">
          <Info aria-hidden="true" />
          <span>{WORK_NOTICE}</span>
        </p>
      </section>
      <PhotoCredits
        photos={[powerPhotos.amarilis]}
        intro="Foto de la portada, en Wikimedia Commons, recortada. No es una obra de la lista:"
      />
    </div>
  );
}

function Cards({
  items,
  now,
  onShow,
}: {
  items: WorkItem[];
  now: number;
  onShow: (item: WorkItem) => void;
}) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="nc-road-list">
        {(all ? items : items.slice(0, PAGE)).map((item) => (
          <li key={itemKey(item)}>
            <WorkCard item={item} now={now} onShow={() => onShow(item)} />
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

function WorkCard({ item, now, onShow }: { item: WorkItem; now: number; onShow: () => void }) {
  const { work } = item;
  const photo = item.news?.image;
  return (
    <article className="nc-road-card nc-power-card nc-work-card">
      {/* Sin una foto autorizada de la propia obra va un plano: otra foto parecería el lugar. */}
      <figure className={`nc-power-photo${photo ? "" : " nc-work-plan"}`}>
        {photo ? (
          <img
            src={photo.url}
            alt={photo.alt}
            width={960}
            height={600}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <WorkIcon type={work.type} />
        )}
        <figcaption>{workTypes[work.type] ?? "Obra"}</figcaption>
      </figure>
      <WorkPlate item={item} now={now} />
      <h3>
        <ItemLink item={item} className="">
          {item.title}
        </ItemLink>
      </h3>
      <p>{item.summary}</p>
      {work.progress && <WorkProgress progress={work.progress} />}
      <p className="nc-road-source">
        <BadgeCheck aria-hidden="true" />
        <span>
          {work.institution ?? item.source.name} · {workZone(item)}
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
        {item.point && (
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
          {NO_WORK_POINT}
        </span>
      )}
      {work.checkedAt && <small>Verificada: {formatMoment(work.checkedAt)}</small>}
    </article>
  );
}

function WorksMap({
  map: { selected, setSelected, box, close },
  items,
  center,
  now,
}: {
  map: ReturnType<typeof useMapCard>;
  items: WorkItem[];
  center: [number, number] | undefined;
  now: number;
}) {
  const located = items.filter(({ point }) => point);
  if (!located.length) return null;
  const points = located.map((item): MapPoint => ({
    key: itemKey(item),
    kind: "work",
    title: item.title,
    point: item.point!,
    label: workStateLabel(item, now),
    mark: <WorkMark type={item.work.type} state={workState(item, now)} />,
  }));
  const chosen = located.find((item) => itemKey(item) === selected);
  const unplaced = items.length - located.length;
  return (
    <section aria-label="Mapa de obras">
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
              label={<WorkLabel type={chosen.work.type} state={workState(chosen, now)} />}
              rows={[
                ["Estado", workStateLabel(chosen, now)],
                ["Distrito", chosen.district],
                ["Entidad", chosen.work.institution],
                ["Actualizado", formatMoment(chosen.changedAt ?? chosen.date)],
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
          {legend.map(([state, label]) => (
            <li key={state}>
              <WorkMark state={state} />
              {label}
            </li>
          ))}
        </ul>
      </div>
      {unplaced > 0 && (
        <p className="nc-security-note nc-tramites-count">
          {unplaced === 1
            ? "1 obra no está en el mapa: su ubicación exacta no está disponible."
            : `${unplaced} obras no están en el mapa: su ubicación exacta no está disponible.`}
        </p>
      )}
    </section>
  );
}
