import { useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  ArrowRight,
  Bell,
  CalendarDays,
  ChevronDown,
  Compass,
  Home,
  Map as MapIcon,
  Menu,
  Newspaper,
  Plus,
  Route as RouteIcon,
  Search,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { categories } from "@/lib/nexociudad-data";

import { CategoryIcon, DistrictPicker, NexoMark } from "./shared";

const primaryLinks = [
  { to: "/", label: "Inicio", icon: Home },
  { slug: "noticias", label: "Noticias", icon: Newspaper },
  { slug: "alertas", label: "Alertas", icon: Bell },
  { slug: "transito", label: "Tránsito", icon: RouteIcon },
  { slug: "agua", label: "Servicios", icon: Compass },
  { to: "/agenda", label: "Agenda", icon: CalendarDays },
  { to: "/mapa", label: "Mapa", icon: MapIcon },
  { to: "/explorar", label: "Explorar", icon: Compass },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [menuOpen, setMenuOpen] = useState(false);
  const activeTitle = categories.find((category) => pathname === `/categoria/${category.slug}`)?.shortTitle;

  return (
    <div className="nc-app-shell">
      <header className="nc-header">
        <Link to="/" className="nc-brand" aria-label="NexoCiudad, inicio">
          <span className="nc-brand-mark"><NexoMark /></span>
          <span className="nc-brand-words"><strong>NexoCiudad</strong><small>Conecta tu ciudad.</small></span>
        </Link>
        <div className="nc-header-location"><span className="nc-location-pulse" /><span>Huánuco</span><ChevronDown /></div>
        <form action="/buscar" method="get" className="nc-global-search">
          <Search aria-hidden="true" />
          <input name="q" aria-label="Buscar en NexoCiudad" placeholder="Buscar en tu ciudad..." />
          <kbd>⌘ K</kbd>
        </form>
        <div className="nc-header-actions">
          <Button type="button" variant="ghost" size="icon" className="nc-notifications" aria-label="Notificaciones próximamente" title="Notificaciones próximamente"><Bell /></Button>
          <Button asChild className="nc-report-button"><Link to="/reportar"><Plus />Reportar</Link></Button>
          <Button type="button" variant="ghost" size="icon" className="nc-menu-button" aria-label={menuOpen ? "Cerrar navegación" : "Abrir navegación"} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</Button>
        </div>
      </header>
      <div className="nc-mobile-search-wrap">
        <form action="/buscar" method="get" className="nc-global-search nc-global-search--mobile">
          <Search aria-hidden="true" /><input name="q" aria-label="Buscar en NexoCiudad" placeholder="¿Qué buscas en tu ciudad?" />
        </form>
      </div>

      <div className="nc-workspace">
        <aside className={`nc-sidebar${menuOpen ? " is-open" : ""}`}>
          <div className="nc-sidebar-city"><span className="nc-sidebar-label">TU CIUDAD</span><strong><span className="nc-city-pin">H</span>Huánuco<ChevronDown /></strong><small>Perú · Región Huánuco</small></div>
          <nav aria-label="Navegación principal" className="nc-primary-nav">
            <span className="nc-sidebar-label">DESCUBRE</span>
            {primaryLinks.map((item) => {
              const Icon = item.icon;
              if ("slug" in item) {
                return <Link key={item.label} to="/categoria/$slug" params={{ slug: item.slug }} onClick={() => setMenuOpen(false)} className="nc-nav-link" activeProps={{ className: "nc-nav-link is-active" }}><Icon aria-hidden="true" />{item.label}{item.label === "Alertas" && <span className="nc-nav-dot" />}</Link>;
              }
              return <Link key={item.label} to={item.to} onClick={() => setMenuOpen(false)} activeOptions={{ exact: item.to === "/" }} className="nc-nav-link" activeProps={{ className: "nc-nav-link is-active" }}><Icon aria-hidden="true" />{item.label}</Link>;
            })}
          </nav>
          <div className="nc-category-nav">
            <div className="nc-sidebar-category-title"><span className="nc-sidebar-label">CATEGORÍAS</span><Link to="/explorar" aria-label="Ver todas las categorías"><ArrowRight /></Link></div>
            <div className="nc-category-nav-list">
              {categories.slice(0, 10).map((category) => <Link key={category.slug} to="/categoria/$slug" params={{ slug: category.slug }} onClick={() => setMenuOpen(false)} className={`nc-category-nav-link${activeTitle === category.shortTitle ? " is-active" : ""}`}><CategoryIcon name={category.icon} />{category.shortTitle}</Link>)}
            </div>
            <Link to="/explorar" className="nc-all-categories">Ver las 16 categorías <ArrowRight /></Link>
          </div>
          <div className="nc-sidebar-district"><DistrictPicker label="FILTRAR POR ZONA" /></div>
          <div className="nc-sidebar-foot"><span className="nc-foot-mark"><NexoMark /></span><span>Hecho para Huánuco</span><span className="nc-foot-dot" /></div>
        </aside>

        <main className="nc-main" id="contenido">
          <div className="nc-main-mobile-title"><span>{activeTitle ?? (pathname === "/" ? "Tu ciudad" : "NexoCiudad")}</span><span className="nc-live-label"><i /> DEMO</span></div>
          {children}
          <footer className="nc-footer">
            <div className="nc-footer-brand"><span className="nc-brand-mark"><NexoMark /></span><span><strong>NexoCiudad</strong><small>Conecta tu ciudad.</small></span></div>
            <span>Una ciudad más conectada empieza aquí.</span>
            <div className="nc-footer-links"><Link to="/explorar">Acerca de</Link><a href="mailto:hola@nexociudad.pe">Contacto</a><a href="mailto:hola@nexociudad.pe?subject=Fuentes">Fuentes</a><Link to="/privacidad">Privacidad</Link></div>
            <small className="nc-footer-note">Versión de demostración · Huánuco, Perú</small>
          </footer>
        </main>
        <div className="nc-sidebar-scrim" onClick={() => setMenuOpen(false)} aria-hidden="true" />
      </div>

      <nav className="nc-bottom-nav" aria-label="Navegación móvil">
        <Link to="/" activeOptions={{ exact: true }} activeProps={{ className: "is-active" }}><Home /><span>Inicio</span></Link>
        <Link to="/explorar" activeProps={{ className: "is-active" }}><Compass /><span>Explorar</span></Link>
        <Link to="/mapa" activeProps={{ className: "is-active" }}><MapIcon /><span>Mapa</span></Link>
        <Link to="/agenda" activeProps={{ className: "is-active" }}><CalendarDays /><span>Agenda</span></Link>
        <Link to="/reportar" activeProps={{ className: "is-active" }}><Plus /><span>Reportar</span></Link>
      </nav>
    </div>
  );
}