import { useId, useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  BadgeCheck,
  CircleCheck,
  CircleHelp,
  Clock,
  ExternalLink,
  Info,
  MapPin,
  MapPinOff,
  MessageCircle,
  Phone,
  Search,
  TriangleAlert,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useNow } from "@/hooks/use-now";
import { formatMoment } from "@/lib/calendar";
import { itemKey, sourceLabel, type CityItem, type LoadedContent } from "@/lib/city-content";
import { districtCenters } from "@/lib/map-config";
import {
  matchesPower,
  matchesText,
  NO_POWER_POINT,
  POWER_WARNING,
  powerContacts,
  powerPriority,
  powerReports,
  powerState,
  powerStateLabel,
  powerStates,
  powerTypes,
  powerZone,
  reportChannel,
  situations,
  splitPower,
  type PowerFilters,
  type PowerItem,
  type PowerState,
} from "@/lib/power";
import { localPowerPhotos, powerPhoto, powerPhotos, referenceAuthors } from "@/lib/power-photos";
import { districtSlug } from "@/lib/traffic";
import { InstitutionMark, PowerLabel, PowerMark } from "./map-kind";
import { MapView, type MapPoint } from "./map-view";
import { PhotoCredits } from "./photo-credits";
import { CallButton, DirectionsButton, PopupCard, Select, useMapCard } from "./procedures-page";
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
const plates: Record<PowerState, { icon: LucideIcon; tone: string }> = {
  active: { icon: Zap, tone: "closed" },
  scheduled: { icon: Clock, tone: "limited" },
  unconfirmed: { icon: CircleHelp, tone: "pending" },
  resolved: { icon: CircleCheck, tone: "open" },
  expired: { icon: Clock, tone: "pending" },
};

/** El estado, con icono y palabra: el color solo acompaña. */
export function PowerPlate({ item, now }: { item: PowerItem; now: number }) {
  const { icon: Icon, tone } = plates[powerState(item, now) ?? "unconfirmed"];
  return (
    <span className={`nc-road-plate nc-power-plate is-${tone}`}>
      <Icon aria-hidden="true" />
      {powerStateLabel(item, now)}
    </span>
  );
}

export function PowerPage({
  initial,
  filters,
  onChange,
}: {
  initial?: LoadedContent;
  filters: PowerFilters;
  onChange: (filters: PowerFilters) => void;
}) {
  const [query, setQuery] = useState("");
  const dateId = useId();
  const content = useCityContent(initial);
  const now = useNow();
  const { districts } = useCatalogs();
  const all = useMemo(() => splitPower(content.data ?? [], now), [content.data, now]);
  const map = useMapCard();

  const notices = [...all.incidents, ...all.safety, ...all.guides, ...all.projects];
  const zones = new Map(districts.map(({ slug, name }) => [slug, name]));
  for (const { district } of all.incidents)
    if (district) zones.set(districtSlug(district), district);
  const types = Object.keys(powerTypes).filter((type) =>
    notices.some(({ power }) => power.type === type),
  );
  const institutions = new Map(
    notices.flatMap(({ power }) =>
      power.institution ? [[districtSlug(power.institution), power.institution] as const] : [],
    ),
  );
  // Un valor de la dirección que ya no existe no deja la página vacía.
  const known: PowerFilters = {
    tema: filters.tema && types.includes(filters.tema) ? filters.tema : undefined,
    distrito: filters.distrito && zones.has(filters.distrito) ? filters.distrito : undefined,
    entidad: filters.entidad && institutions.has(filters.entidad) ? filters.entidad : undefined,
    situacion: filters.situacion,
    fecha: filters.fecha,
  };
  const set = (more: PowerFilters) => onChange({ ...known, ...more });
  const filtering = Object.values(known).some(Boolean) || query.trim() !== "";
  const here = (items: PowerItem[]) =>
    items.filter((item) => matchesPower(item, known, query, now));
  // Oficinas y trámites no tienen estado, fecha ni tipo de aviso.
  const directory = !(known.tema || known.situacion || known.fecha || known.entidad);
  const texts = (items: CityItem[]) =>
    directory ? items.filter((item) => matchesText(item, query)) : [];
  const incidents = here(all.incidents);
  const safety = here(all.safety);
  const guides = here(all.guides);
  const projects = here(all.projects);
  const offices = texts(all.offices);
  const procedures = texts(all.procedures);
  const total =
    incidents.length +
    safety.length +
    guides.length +
    projects.length +
    offices.length +
    procedures.length;
  const isActive = (item: PowerItem) => powerState(item, now) === "active";
  const groups = [
    { id: "riesgos", title: "Riesgos eléctricos", items: here(all.risks) },
    {
      id: "activos",
      title: all.cuts.every(isActive) ? "Cortes activos" : "Cortes activos y por confirmar",
      items: here(all.cuts),
    },
    { id: "programados", title: "Cortes programados", items: here(all.planned) },
    { id: "alumbrado", title: "Alumbrado público", items: here(all.lights) },
    { id: "resueltos", title: "Resueltos hace poco", items: here(all.solved) },
  ];
  const board = [
    { id: "activos", label: "Cortes activos", total: all.cuts.filter(isActive).length },
    { id: "programados", label: "Cortes programados", total: all.planned.length },
    {
      id: "riesgos",
      label: "Riesgos",
      total: all.risks.filter((item) => powerState(item, now) !== "resolved").length,
    },
    {
      id: "alumbrado",
      label: "Alumbrado",
      total: all.lights.filter((item) => powerState(item, now) !== "resolved").length,
    },
  ];
  const quiet = board.every((cell) => cell.total === 0);
  const checked = all.incidents
    .flatMap(({ power }) => power.checkedAt ?? [])
    .sort((a, b) => Date.parse(b) - Date.parse(a))[0];
  const news = (content.data ?? [])
    .filter((item) => item.category === "electricidad" && item.news?.isNews)
    .slice(0, 3);

  return (
    <div className="nc-page nc-content-page nc-security-page nc-tramites-page nc-power-page">
      <PageTitle
        eyebrow="SERVICIOS · HUÁNUCO"
        title="Electricidad y alumbrado"
        description="Información confiable sobre energía, iluminación pública, cortes, seguridad eléctrica y canales oficiales de atención."
      />
      <p className="nc-power-warning">
        <TriangleAlert aria-hidden="true" />
        <span>{POWER_WARNING}</span>
      </p>
      <ContentStatus content={content} />

      {content.data && (
        <section
          className={`nc-power-board${quiet ? "" : " is-lit"}`}
          aria-labelledby="nc-power-now"
        >
          <span className="nc-power-lamp" aria-hidden="true">
            <Zap />
          </span>
          <div>
            <h2 id="nc-power-now">
              {quiet ? "No hay cortes confirmados ahora" : "Avisos eléctricos vigentes"}
            </h2>
            <p>
              {all.cuts.length > 0 && quiet
                ? "Hay avisos por confirmar más abajo."
                : quiet
                  ? "No encontramos un comunicado oficial vigente para Huánuco. Si te falta la luz, consulta a Electrocentro."
                  : "Según los comunicados oficiales que registró el equipo."}{" "}
              Los revisamos a mano: puede haber cortes que aún no estén aquí.
            </p>
            {checked && <p>Última verificación: {formatMoment(checked)}</p>}
            <a
              className="nc-power-lookup"
              href={powerContacts.company.outages}
              target="_blank"
              rel="noreferrer"
            >
              Consulta tu suministro en Electrocentro
              <ExternalLink aria-hidden="true" />
              <span className="sr-only"> (en otra pestaña)</span>
            </a>
          </div>
          <ul>
            {board.map(({ id, label, total: count }) => (
              <li key={id} className={count ? "is-on" : undefined}>
                {count ? (
                  <a href={`#${id}`}>
                    <strong>{count}</strong>
                    {label}
                  </a>
                ) : (
                  <span>
                    <strong>0</strong>
                    {label}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="nc-power-filters" role="search" aria-label="Buscar avisos eléctricos">
        <label className="nc-list-search">
          <Search aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Calle, zona o trámite…"
            aria-label="Buscar una zona o un trámite"
          />
        </label>
        <Select
          label="Distrito"
          all="Todos los distritos"
          value={known.distrito}
          options={[...zones]}
          onChange={(distrito) => set({ distrito })}
        />
        {/* Sin avisos, estos filtros no tendrían nada que filtrar. */}
        {types.length > 1 && (
          <Select
            label="Tipo de aviso"
            all="Todos los tipos"
            value={known.tema}
            options={types.map((type) => [type, powerTypes[type]!])}
            onChange={(tema) => set({ tema })}
          />
        )}
        {all.incidents.length > 0 && (
          <>
            <Select
              label="Estado"
              all="Todos los estados"
              value={known.situacion}
              options={Object.entries(situations).map(([key, state]) => [key, powerStates[state]])}
              onChange={(situacion) => set({ situacion: situacion as PowerFilters["situacion"] })}
            />
            <span className="nc-power-date">
              <label htmlFor={dateId}>Día</label>
              <input
                id={dateId}
                type="date"
                value={known.fecha ?? ""}
                onChange={(event) => set({ fecha: event.target.value || undefined })}
              />
            </span>
          </>
        )}
        {institutions.size > 1 && (
          <Select
            label="Institución"
            all="Todas las instituciones"
            value={known.entidad}
            options={[...institutions]}
            onChange={(entidad) => set({ entidad })}
          />
        )}
      </div>
      <p className="nc-results-count" role="status">
        {filtering && `${total} ${total === 1 ? "resultado" : "resultados"} con estos filtros`}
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
      {content.data && filtering && total === 0 && (
        <EmptyState
          title="Nada con estos filtros"
          description="Prueba con otra palabra, otro día o todos los distritos."
        />
      )}

      <PowerMap
        map={map}
        incidents={incidents}
        offices={offices}
        center={districtCenters[zones.get(known.distrito ?? "") ?? ""]}
        now={now}
      />
      {groups.map(
        ({ id, title, items }) =>
          items.length > 0 && (
            <section key={id} id={id}>
              <SectionHeading title={title} />
              <Cards
                items={items}
                render={(item) => (
                  <IncidentCard item={item} now={now} onShow={() => map.show(itemKey(item))} />
                )}
              />
            </section>
          ),
      )}

      <Channels />

      {safety.length > 0 && (
        <section>
          <SectionHeading title="Consejos de seguridad" />
          <Cards items={safety} render={(item) => <InfoCard item={item} />} />
        </section>
      )}
      {guides.length + procedures.length > 0 && (
        <section>
          <SectionHeading title="Trámites y reclamos" />
          <Cards items={[...guides, ...procedures]} render={(item) => <InfoCard item={item} />} />
        </section>
      )}
      {offices.length > 0 && (
        <section>
          <SectionHeading title="Oficinas de atención" />
          <Cards items={offices} render={(item) => <OfficeCard item={item} />} />
        </section>
      )}
      {projects.length > 0 && (
        <section>
          <SectionHeading title="Electrificación y comunicados" />
          <Cards items={projects} render={(item) => <InfoCard item={item} />} />
        </section>
      )}
      {news.length > 0 && !filtering && (
        <section>
          <SectionHeading title="Noticias de electricidad" />
          <div className="nc-post-list">
            {news.map((item) => (
              <PostCard key={item.ref} item={item} compact />
            ))}
          </div>
        </section>
      )}

      <PhotoCredits
        photos={localPowerPhotos}
        intro="De la región, en Wikimedia Commons, recortadas. Muestran la zona, no la oficina:"
      >
        <p>De referencia, no tomadas en Huánuco: {referenceAuthors}, en Unsplash.</p>
      </PhotoCredits>
    </div>
  );
}

/** El título ya lo dice todo: para un lector de pantalla solo cuenta el lugar de la foto. */
function CardPhoto({ item }: { item: CityItem }) {
  const photo = powerPhoto(item);
  // Un paisaje ajeno junto a una obra local necesita decir que no es ese lugar.
  const caption = photo?.place ?? (photo === powerPhotos.postes ? "Foto de referencia" : null);
  return photo ? (
    <figure className="nc-power-photo">
      <img src={photo.url} alt="" width={960} height={600} loading="lazy" decoding="async" />
      {caption && (
        <figcaption>
          {photo.place && (
            <>
              <MapPin aria-hidden="true" />
              <span className="sr-only">Foto: </span>
            </>
          )}
          {caption}
        </figcaption>
      )}
    </figure>
  ) : null;
}

const cardClass = (item: CityItem) => `nc-road-card${powerPhoto(item) ? " nc-power-card" : ""}`;

function Cards<T extends CityItem>({
  items,
  render,
}: {
  items: T[];
  render: (item: T) => ReactNode;
}) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="nc-road-list">
        {(all ? items : items.slice(0, PAGE)).map((item) => (
          <li key={itemKey(item)}>{render(item)}</li>
        ))}
      </ul>
      {!all && items.length > PAGE && (
        <Button
          type="button"
          variant="outline"
          className="nc-power-more"
          onClick={() => setAll(true)}
        >
          Ver los {items.length}
        </Button>
      )}
    </>
  );
}

function PowerMap({
  map: { selected, setSelected, box, close },
  incidents,
  offices,
  center,
  now,
}: {
  map: ReturnType<typeof useMapCard>;
  incidents: PowerItem[];
  offices: CityItem[];
  center: [number, number] | undefined;
  now: number;
}) {
  // Lo resuelto sale del mapa y sigue en su lista hasta que vence.
  const items: CityItem[] = [
    ...incidents.filter((item) => powerState(item, now) !== "resolved"),
    ...offices,
  ].filter(({ point }) => point);
  const points = items.map((item): MapPoint => ({
    key: itemKey(item),
    title: item.title,
    point: item.point!,
    ...(item.power
      ? { kind: "power", label: item.kind, mark: <PowerMark type={item.power.type} /> }
      : { kind: "institution", label: "Oficina", mark: <InstitutionMark type="municipalidad" /> }),
  }));
  if (!points.length) return null;
  const chosen = items.find((item) => itemKey(item) === selected);
  const notice = chosen?.power ? (chosen as PowerItem) : undefined;
  return (
    <section aria-label="Mapa de avisos y oficinas">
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
                : items[0]?.power
                  ? { point: points[0]!.point, zoom: 13 }
                  : null
          }
          onSelect={setSelected}
        >
          {chosen && (
            <PopupCard
              key={selected}
              item={chosen}
              label={notice ? <PowerLabel type={notice.power.type} /> : <OfficeLabel />}
              rows={
                notice
                  ? [
                      ["Estado", powerStateLabel(notice, now)],
                      ["Distrito", powerZone(notice)],
                      ["Actualizado", formatMoment(notice.changedAt ?? notice.date)],
                      ["Fuente", notice.source.name],
                    ]
                  : [
                      ["Dirección", chosen.institution!.address],
                      ["Horario", chosen.institution!.hours],
                    ]
              }
              missing={NOT_STATED}
              actions={<CallButton item={chosen} />}
              // A una avería no se guía a nadie; a una oficina, sí.
              directions={!notice}
              onClose={close}
            />
          )}
        </MapView>
        <ul className="nc-map-legend" aria-label="Leyenda del mapa">
          {[
            ["corte-programado", "Corte programado"],
            ["riesgo", "Emergencia o riesgo"],
            ["alumbrado", "Alumbrado público"],
          ].map(([type, label]) => (
            <li key={type}>
              <PowerMark type={type!} />
              {label}
            </li>
          ))}
          <li>
            <InstitutionMark type="municipalidad" />
            Oficina de atención
          </li>
        </ul>
      </div>
    </section>
  );
}

function SourceLine({ item }: { item: CityItem }) {
  return (
    <p className="nc-road-source">
      <BadgeCheck aria-hidden="true" />
      <span>
        {sourceLabel(item)}: {item.power?.institution ?? item.source.name}
      </span>
    </p>
  );
}

function OfficialLink({ item, children }: { item: CityItem; children: ReactNode }) {
  return item.source.url ? (
    <Button asChild variant="outline">
      <a href={item.source.url} target="_blank" rel="noreferrer">
        {children}
        <ExternalLink aria-hidden="true" />
        <span className="sr-only">: {item.title} (en otra pestaña)</span>
      </a>
    </Button>
  ) : null;
}

function IncidentCard({ item, now, onShow }: { item: PowerItem; now: number; onShow: () => void }) {
  const { power } = item;
  const channel = reportChannel(power.type);
  const located = item.point && powerState(item, now) !== "resolved";
  const rows: [string, string | null][] = [
    ["Zona", power.area],
    ["Distrito", powerZone(item)],
    ["Empieza", power.startsAt && formatMoment(power.startsAt)],
    ["Vuelve la luz", power.restoresAt ? `${formatMoment(power.restoresAt)} (estimado)` : null],
  ];
  return (
    <article className="nc-road-card">
      <div className="nc-road-top">
        <PowerPlate item={item} now={now} />
        {powerPriority(item, now) === "alta" && (
          <span className="nc-power-priority">Prioridad alta</span>
        )}
      </div>
      <PowerLabel type={power.type} />
      <h3>
        <ItemLink item={item} className="">
          {item.title}
        </ItemLink>
      </h3>
      <p>{item.summary}</p>
      <dl>
        {rows.map(([label, value]) =>
          // Alumbrado y riesgos no tienen hora de vuelta de la luz.
          label === "Vuelve la luz" && !value && !power.type.startsWith("corte") ? null : (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value ?? NOT_STATED}</dd>
            </div>
          ),
        )}
      </dl>
      {power.advice && (
        <p className="nc-road-detour">
          <strong>Qué hacer:</strong> {power.advice}
        </p>
      )}
      <SourceLine item={item} />
      <div className="nc-tramite-actions">
        <OfficialLink item={item}>Ver comunicado oficial</OfficialLink>
        <Button asChild variant="ghost">
          <a href={channel.url} target="_blank" rel="noreferrer">
            Cómo reportar un problema
            <span className="sr-only"> a {channel.name} (en otra pestaña)</span>
          </a>
        </Button>
        {located && (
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
          {NO_POWER_POINT}
        </span>
      )}
      <small>
        {power.checkedAt && `Verificado: ${formatMoment(power.checkedAt)} · `}
        Actualizado: {formatMoment(item.changedAt ?? item.date)}
      </small>
    </article>
  );
}

/** Consejo, trámite o comunicado: se lee completo en su ficha. */
function InfoCard({ item }: { item: CityItem }) {
  const checked = item.power?.checkedAt;
  return (
    <article className={cardClass(item)}>
      <CardPhoto item={item} />
      {item.power ? (
        <PowerLabel type={item.power.type} />
      ) : (
        <p className="nc-road-kind">{item.procedure?.institution?.name}</p>
      )}
      <h3>
        <ItemLink item={item} className="">
          {item.title}
        </ItemLink>
      </h3>
      <p>{item.summary}</p>
      <SourceLine item={item} />
      <div className="nc-tramite-actions">
        <OfficialLink item={item}>Ver fuente oficial</OfficialLink>
      </div>
      {checked && <small>Verificado: {formatMoment(checked)}</small>}
    </article>
  );
}

const OfficeLabel = () => (
  <span className="nc-map-kind">
    <InstitutionMark type="municipalidad" />
    Oficina de atención
  </span>
);

function OfficeCard({ item }: { item: CityItem }) {
  return (
    <article className={cardClass(item)}>
      <CardPhoto item={item} />
      <OfficeLabel />
      <h3>
        <ItemLink item={item} className="">
          {item.title}
        </ItemLink>
      </h3>
      <dl>
        <div>
          <dt>Dirección</dt>
          <dd>{item.institution!.address ?? NOT_STATED}</dd>
        </div>
        <div>
          <dt>Horario</dt>
          <dd>{item.institution!.hours ?? NOT_STATED}</dd>
        </div>
      </dl>
      <SourceLine item={item} />
      <div className="nc-tramite-actions">
        <CallButton item={item} />
        <DirectionsButton item={item} />
      </div>
    </article>
  );
}

/** NexoCiudad no recibe averías: cada botón lleva al canal de quien las atiende. */
function Channels() {
  const { company, regulator } = powerContacts;
  return (
    <section className="nc-road-report" aria-labelledby="nc-power-report">
      <h2 id="nc-power-report">¿Qué problema tienes?</h2>
      <p>
        Estos botones abren el canal oficial que recibe tu aviso. NexoCiudad no atiende averías ni
        puede prometer una solución.
      </p>
      <ul className="nc-biz-types">
        {powerReports.map(({ type, label }) => {
          const channel = reportChannel(type);
          return (
            <li key={type}>
              <a href={channel.url} target="_blank" rel="noreferrer">
                <PowerMark type={type} />
                <span className="nc-power-channel">
                  {label}
                  <small>
                    {channel.name}
                    <span className="sr-only"> (en otra pestaña)</span>
                  </small>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
      <div className="nc-tramite-actions nc-power-calls">
        <Button asChild>
          <a href={`tel:${company.phone.replace(/\s/g, "")}`}>
            <Phone aria-hidden="true" />
            {company.name}: {company.phone}
          </a>
        </Button>
        <Button asChild variant="outline">
          <a href={company.whatsapp} target="_blank" rel="noreferrer">
            <MessageCircle aria-hidden="true" />
            WhatsApp de {company.name}
            <span className="sr-only"> (en otra pestaña)</span>
          </a>
        </Button>
        <Button asChild variant="outline">
          <a href={`tel:${regulator.phone}`}>
            <Phone aria-hidden="true" />
            {regulator.name}: {regulator.phone}
          </a>
        </Button>
      </div>
      <p className="nc-power-note">
        <Info aria-hidden="true" />
        <span>
          Teléfonos comprobados en gob.pe el 22 de diciembre de 2026.{" "}
          <Link to="/categoria/$slug" params={{ slug: "tramites" }}>
            Ver más instituciones
          </Link>
        </span>
      </p>
    </section>
  );
}
