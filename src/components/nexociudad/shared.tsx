import { createContext, useContext, useMemo, type FormEvent, type ReactNode } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowDownRight,
  BadgeCheck,
  ArrowRight,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  CircleCheckBig,
  ChevronDown,
  CircleHelp,
  Clock3,
  Hammer,
  RefreshCw,
  CloudSun,
  Construction,
  Droplets,
  GraduationCap,
  HeartPulse,
  Landmark,
  Map as MapIcon,
  MapPin,
  Menu,
  MessagesSquare,
  Newspaper,
  Route,
  Search,
  ShieldCheck,
  ShieldQuestion,
  Siren,
  Store,
  TriangleAlert,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { cityContentQuery, type CityItem, type LoadedContent } from "@/lib/city-content";
import { ALL_DISTRICTS, saveDistrict, useSavedDistrict } from "@/lib/district-choice";
import { localCatalogs, type Catalogs } from "@/lib/nexociudad-api";
import type { CityCategory } from "@/lib/nexociudad-data";
import { zoneLabel } from "@/lib/traffic";
import { isWork, workZone } from "@/lib/works";
import { storedAlertStates } from "@/lib/alerts";

const iconSet: Record<string, LucideIcon> = {
  newspaper: Newspaper,
  siren: Siren,
  route: Route,
  construction: Construction,
  droplets: Droplets,
  zap: Zap,
  "cloud-sun": CloudSun,
  "calendar-days": CalendarDays,
  "heart-pulse": HeartPulse,
  "graduation-cap": GraduationCap,
  "shield-check": ShieldCheck,
  landmark: Landmark,
  store: Store,
  "briefcase-business": BriefcaseBusiness,
  "map-pin": MapPin,
  "messages-square": MessagesSquare,
};

export function CategoryIcon({ name, className = "" }: { name: string; className?: string }) {
  const Icon = iconSet[name] ?? CircleHelp;
  return <Icon aria-hidden="true" className={className} />;
}

type CityContextValue = {
  /** Nombre del distrito, o «Todos». */
  district: string;
  setDistrict: (district: string) => void;
  catalogs: Catalogs;
};

const CityContext = createContext<CityContextValue | null>(null);

/** Distrito elegido y catálogos de la base, que trae la ruta raíz. */
export function CityProvider({
  catalogs: loaded,
  children,
}: {
  catalogs?: Catalogs | undefined;
  children: ReactNode;
}) {
  const saved = useSavedDistrict();
  const value = useMemo(() => {
    const catalogs = loaded ?? localCatalogs();
    // Un distrito que ya no existe no puede dejar la web filtrada sin que se note.
    const known = catalogs.districts.some(({ name }) => name === saved);
    return { catalogs, district: known ? saved : ALL_DISTRICTS, setDistrict: saveDistrict };
  }, [loaded, saved]);
  return <CityContext.Provider value={value}>{children}</CityContext.Provider>;
}

export function useCityDistrict() {
  const context = useContext(CityContext);
  if (!context) throw new Error("useCityDistrict must be used inside CityProvider");
  return context;
}

/** Categorías y distritos activos en la base. */
export function useCatalogs() {
  const { categories, districts } = useCityDistrict().catalogs;
  return {
    categories,
    districts,
    getCategory: (slug: string) => categories.find((category) => category.slug === slug),
  };
}

export { BrandName, NexoMark } from "./brand-mark";

export function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="nc-page-title">
      <div>
        {eyebrow && <p className="nc-eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="nc-page-description">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function SectionHeading({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="nc-section-heading">
      <h2>{title}</h2>
      {action}
    </div>
  );
}

export function SectionLink({ to, children }: { to: string; children: ReactNode }) {
  if (to === "/explorar") {
    return (
      <Link to="/explorar" className="nc-text-link">
        {children}
        <ArrowRight aria-hidden="true" />
      </Link>
    );
  }
  if (to === "/agenda") {
    return (
      <Link to="/agenda" className="nc-text-link">
        {children}
        <ArrowRight aria-hidden="true" />
      </Link>
    );
  }
  return (
    <Link to="/mapa" className="nc-text-link">
      {children}
      <ArrowRight aria-hidden="true" />
    </Link>
  );
}

export function CategoryCard({ category }: { category: CityCategory }) {
  return (
    <Link to="/categoria/$slug" params={{ slug: category.slug }} className="nc-category-card">
      <span className="nc-category-icon">
        <CategoryIcon name={category.icon} />
      </span>
      <span className="nc-category-copy">
        <strong>{category.shortTitle}</strong>
        <small>{category.group}</small>
      </span>
      <ArrowDownRight className="nc-card-arrow" aria-hidden="true" />
    </Link>
  );
}

/** Contenido publicado. `initial` es lo que ya trajo el servidor con la página. */
export function useCityContent(initial?: LoadedContent) {
  return useQuery({
    ...cityContentQuery,
    ...(initial ? { initialData: initial.items, initialDataUpdatedAt: initial.loadedAt } : {}),
  });
}

/** Aviso mientras carga o si falla. Con contenido al día no muestra nada. */
export function ContentStatus({
  content,
}: {
  content: Pick<UseQueryResult<unknown>, "data" | "isError" | "isPending" | "refetch">;
}) {
  if (content.isError)
    return (
      <div className="nc-demo-notice" role="alert">
        <span className="nc-demo-dot" />
        <span>
          {content.data
            ? "No pudimos actualizar la información: puede haber cambiado. "
            : "No pudimos cargar la información. "}
          <button type="button" className="underline" onClick={() => void content.refetch()}>
            Reintentar
          </button>
        </span>
      </div>
    );
  if (!content.isPending) return null;
  return (
    <div className="nc-skeleton" role="status">
      <span className="sr-only">Cargando la información…</span>
      <span />
      <span />
      <span />
    </div>
  );
}

/** Búsqueda sin recargar la página, para no perder el distrito elegido. */
export function SearchForm({
  label,
  className,
  children,
  onDone,
}: {
  /** Nombre del buscador para lectores de pantalla, si hay más de uno en la página. */
  label?: string;
  className: string;
  children: ReactNode;
  onDone?: () => void;
}) {
  const navigate = useNavigate();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    void navigate({ to: "/buscar", search: { q } });
    onDone?.();
  }
  return (
    <form
      action="/buscar"
      method="get"
      role="search"
      aria-label={label}
      className={className}
      onSubmit={submit}
    >
      {children}
    </form>
  );
}

const tagStyles: Record<string, { icon: LucideIcon; tone: string }> = {
  "Cierre vigente": { icon: TriangleAlert, tone: "is-attention" },
  "Pendiente de confirmación": { icon: ShieldQuestion, tone: "is-attention" },
  "Fuente oficial": { icon: Landmark, tone: "is-official" },
  Verificado: { icon: BadgeCheck, tone: "is-verified" },
  Publicado: { icon: BadgeCheck, tone: "is-verified" },
  "En actualización": { icon: RefreshCw, tone: "is-attention" },
  "En atención": { icon: Hammer, tone: "is-attention" },
  Resuelto: { icon: CircleCheckBig, tone: "is-verified" },
};

/** Verificación o vigencia: siempre con icono y texto, nunca solo color. */
export function StatusTag({ tag }: { tag: string }) {
  const { icon: Icon, tone } = tagStyles[tag] ?? { icon: ShieldQuestion, tone: "" };
  return (
    <span className={`nc-tag ${tone}`}>
      <Icon aria-hidden="true" />
      {tag}
    </span>
  );
}

export function ItemLink({
  item,
  className,
  children,
}: {
  item: CityItem;
  className: string;
  children: ReactNode;
}) {
  if (item.type === "publication")
    return (
      <Link to="/publicacion/$postId" params={{ postId: item.ref }} className={className}>
        {children}
      </Link>
    );
  if (item.type === "event")
    return (
      <Link to="/evento/$slug" params={{ slug: item.ref }} className={className}>
        {children}
      </Link>
    );
  if (item.type === "service")
    return (
      <Link to="/servicio/$slug" params={{ slug: item.ref }} className={className}>
        {children}
      </Link>
    );
  if (item.type === "place")
    return (
      <Link to="/lugar/$slug" params={{ slug: item.ref }} className={className}>
        {children}
      </Link>
    );
  if (item.type === "community")
    return (
      <Link to="/comunidad/$slug" params={{ slug: item.ref }} className={className}>
        {children}
      </Link>
    );
  return (
    <Link to="/cierre/$id" params={{ id: item.ref }} className={className}>
      {children}
    </Link>
  );
}

export function PostCard({
  item,
  compact = false,
  heading: Heading = "h3",
}: {
  item: CityItem;
  compact?: boolean;
  heading?: "h2" | "h3";
}) {
  const category = useCatalogs().getCategory(item.category);
  // Una alerta ya cerrada se lee, pero no llama la atención.
  const alert =
    item.type === "closure" ||
    (item.category === "alertas" && (!item.alert || item.alert.state === "active"));
  return (
    <ItemLink item={item} className={`nc-post-card${alert ? " nc-post-card--alert" : ""}`}>
      {alert && <TriangleAlert className="nc-alert-icon" aria-hidden="true" />}
      <div className="nc-post-body">
        <span className="nc-post-topline">
          <span className="nc-kind">
            <CategoryIcon name={category?.icon ?? "newspaper"} />
            {category?.shortTitle ?? "Ciudad"}
          </span>
          <StatusTag tag={item.tag} />
        </span>
        <Heading>{item.title}</Heading>
        <p>{item.summary}</p>
        <span className="nc-post-meta">
          <span>
            <MapPin aria-hidden="true" />
            {item.district ??
              item.service?.coverage ??
              (isWork(item) ? workZone(item) : zoneLabel(item))}
          </span>
          <span>
            <Clock3 aria-hidden="true" />
            {item.type === "closure" || item.type === "event"
              ? item.status
              : item.alert && item.alert.state !== "active"
                ? storedAlertStates[item.alert.state]
                : item.dateLabel}
          </span>
        </span>
        {!compact && <span className="nc-post-source">Fuente: {item.source.name}</span>}
      </div>
    </ItemLink>
  );
}

export function DistrictPicker({ label = "Distrito" }: { label?: string }) {
  const { district, setDistrict } = useCityDistrict();
  const { districts } = useCatalogs();
  return (
    <label className="nc-district-picker">
      <span>{label}</span>
      <span className="nc-select-wrap">
        <select
          value={district}
          onChange={(event) => setDistrict(event.target.value)}
          aria-label={label}
        >
          <option value={ALL_DISTRICTS}>Todos los distritos</option>
          {districts.map((item) => (
            <option key={item.slug} value={item.name}>
              {item.name}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" />
      </span>
    </label>
  );
}

export function CategoryGrid({ items }: { items?: CityCategory[] }) {
  const { categories } = useCatalogs();
  return (
    <div className="nc-category-grid">
      {(items ?? categories).map((category) => (
        <CategoryCard key={category.slug} category={category} />
      ))}
    </div>
  );
}

export function DistrictPill({ district }: { district: string }) {
  return (
    <span className="nc-district-pill">
      <MapPin />
      {district}
    </span>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="nc-demo-notice">
      <span className="nc-demo-dot" />
      <span>{children}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon = <Search />,
  heading: Heading = "h3",
}: {
  title: string;
  description: string;
  icon?: ReactNode;
  heading?: "h2" | "h3";
}) {
  return (
    <div className="nc-empty-state">
      <span aria-hidden="true">{icon}</span>
      <Heading>{title}</Heading>
      <p>{description}</p>
    </div>
  );
}

export function InlineNotice({ children }: { children: ReactNode }) {
  return (
    <div className="nc-inline-notice">
      <Check aria-hidden="true" />
      {children}
    </div>
  );
}

export { Button, Bell, MapIcon, Menu, Search, X };
