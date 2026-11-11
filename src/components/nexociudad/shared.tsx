import { createContext, useContext, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowDownRight,
  ArrowRight,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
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
  Siren,
  Store,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { categories, districts, type CityCategory, type CityPost, type District } from "@/lib/nexociudad-data";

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
  district: District | "Todos";
  setDistrict: (district: District | "Todos") => void;
};

const CityContext = createContext<CityContextValue | null>(null);

export function CityProvider({ children }: { children: ReactNode }) {
  const [district, setDistrict] = useState<District | "Todos">("Todos");
  return <CityContext.Provider value={{ district, setDistrict }}>{children}</CityContext.Provider>;
}

export function useCityDistrict() {
  const context = useContext(CityContext);
  if (!context) throw new Error("useCityDistrict must be used inside CityProvider");
  return context;
}

export function NexoMark({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 40 40" fill="none">
      <path d="M8 30V10l24 20V10" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="8" cy="10" r="3" fill="currentColor" />
      <circle cx="32" cy="30" r="3" fill="currentColor" />
    </svg>
  );
}

export function PageTitle({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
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
  return <div className="nc-section-heading"><h2>{title}</h2>{action}</div>;
}

export function SectionLink({ to, children }: { to: string; children: ReactNode }) {
  if (to === "/explorar") {
    return <Link to="/explorar" className="nc-text-link">{children}<ArrowRight aria-hidden="true" /></Link>;
  }
  if (to === "/agenda") {
    return <Link to="/agenda" className="nc-text-link">{children}<ArrowRight aria-hidden="true" /></Link>;
  }
  return <Link to="/mapa" className="nc-text-link">{children}<ArrowRight aria-hidden="true" /></Link>;
}

export function CategoryCard({ category }: { category: CityCategory }) {
  return (
    <Link to="/categoria/$slug" params={{ slug: category.slug }} className="nc-category-card">
      <span className="nc-category-icon"><CategoryIcon name={category.icon} /></span>
      <span className="nc-category-copy"><strong>{category.shortTitle}</strong><small>{category.group}</small></span>
      <ArrowDownRight className="nc-card-arrow" aria-hidden="true" />
    </Link>
  );
}

export function PostCard({ post, compact = false }: { post: CityPost; compact?: boolean }) {
  const category = categories.find((item) => item.slug === post.category);
  return (
    <Link to="/publicacion/$postId" params={{ postId: post.id }} className={`nc-post-card${compact ? " nc-post-card--compact" : ""}`}>
      <div className="nc-post-topline">
        <span className="nc-kind"><CategoryIcon name={category?.icon ?? "newspaper"} />{category?.shortTitle ?? "Ciudad"}</span>
        <span className="nc-demo-tag">Demostración</span>
      </div>
      <h3>{post.title}</h3>
      <p>{post.summary}</p>
      <div className="nc-post-meta"><span><MapPin />{post.district}</span><span>{post.published}</span></div>
      {!compact && <span className="nc-post-status">{post.status}</span>}
    </Link>
  );
}

export function DistrictPicker({ label = "Distrito" }: { label?: string }) {
  const { district, setDistrict } = useCityDistrict();
  return (
    <label className="nc-district-picker">
      <span>{label}</span>
      <span className="nc-select-wrap"><select value={district} onChange={(event) => setDistrict(event.target.value as District | "Todos")} aria-label={label}>
        <option value="Todos">Todos los distritos</option>
        {districts.map((item) => <option key={item} value={item}>{item}</option>)}
      </select><ChevronDown aria-hidden="true" /></span>
    </label>
  );
}

export function CategoryGrid({ items = categories }: { items?: CityCategory[] }) {
  return <div className="nc-category-grid">{items.map((category) => <CategoryCard key={category.slug} category={category} />)}</div>;
}

export function DistrictPill({ district }: { district: District }) {
  return <span className="nc-district-pill"><MapPin />{district}</span>;
}

export function DemoNotice({ children = "Contenido de demostración. No corresponde a información oficial ni en tiempo real." }: { children?: ReactNode }) {
  return <div className="nc-demo-notice"><span className="nc-demo-dot" /><span>{children}</span></div>;
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="nc-empty-state"><span><Search /></span><h3>{title}</h3><p>{description}</p></div>;
}

export function InlineNotice({ children }: { children: ReactNode }) {
  return <div className="nc-inline-notice"><Check aria-hidden="true" />{children}</div>;
}

export { Button, Bell, MapIcon, Menu, Search, X };