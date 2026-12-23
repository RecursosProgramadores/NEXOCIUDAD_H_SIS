import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link, useHydrated, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  ArrowRight,
  Siren,
  CalendarClock,
  Home,
  Map as MapIcon,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useMobileMenu } from "@/hooks/use-mobile-menu";
import {
  applyPreferences,
  markSeen,
  prefersLessMotion,
  setMenuCollapsed,
  useMenuCollapsed,
} from "@/lib/preferences";
import { Preferences } from "./preferences";
import { BrandName, DistrictPicker, NexoMark, SearchForm } from "./shared";
import { CountBadge, SideNav, useRailTip } from "./side-nav";
import { SiteFooter } from "./site-footer";
import { useNavStatus } from "./use-nav-status";
import { WhatsappFloat } from "./whatsapp";

const PHONE = "(max-width: 680px)";

function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <Link to="/" className="nc-brand" aria-label="NexoCiudad, inicio" onClick={onClick}>
      <span className="nc-brand-mark">
        <NexoMark />
      </span>
      <BrandName />
    </Link>
  );
}

/** Al cambiar de página: entrada suave, y el título se anuncia a los lectores de pantalla. */
function usePageChange() {
  const path = useRouterState({ select: (state) => state.resolvedLocation?.pathname ?? "" });
  const main = useRef<HTMLElement>(null);
  const previous = useRef("");
  const [announced, setAnnounced] = useState("");
  useEffect(() => {
    if (!path) return;
    const slug = /^\/categoria\/([^/]+)$/.exec(path)?.[1];
    if (slug) markSeen(slug);
    const first = previous.current === "";
    const same = previous.current === path;
    previous.current = path;
    if (first || same) return;
    if (!prefersLessMotion())
      main.current?.animate?.(
        [
          { opacity: 0, transform: "translateY(6px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 220, easing: "cubic-bezier(.2, .7, .3, 1)" },
      );
    // El título de la página nueva se escribe justo después de navegar.
    const timer = window.setTimeout(() => setAnnounced(document.title), 100);
    return () => window.clearTimeout(timer);
  }, [path]);
  return { main, announced };
}

/** Con el menú abierto en el teléfono, el tabulador da la vuelta dentro de él. */
function keepFocusInside(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== "Tab") return;
  const stops = [
    ...event.currentTarget.querySelectorAll<HTMLElement>("a[href], button, input, select"),
  ].filter((element) => !element.closest(".nc-side-panel:not(.is-open)") && isShown(element));
  const edge = event.shiftKey ? stops[0] : stops.at(-1);
  if (document.activeElement !== edge) return;
  event.preventDefault();
  (event.shiftKey ? stops.at(-1) : stops[0])?.focus();
}
const isShown = (element: HTMLElement) => getComputedStyle(element).display !== "none";

/** Encabezado, menú y pie de la web. La ruta raíz lo mantiene montado entre páginas. */
export function AppShell({ children }: { children: ReactNode }) {
  const { open, setOpen, openButton, closeButton } = useMobileMenu();
  const close = () => setOpen(false);
  const nav = useNavStatus();
  const { main, announced } = usePageChange();
  const { tip, handlers } = useRailTip();
  const collapsed = useMenuCollapsed();
  const hydrated = useHydrated();
  const navigating = useRouterState({ select: (state) => state.status === "pending" });
  const navigate = useNavigate();
  const search = useRef<HTMLInputElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(applyPreferences, [collapsed]);

  useEffect(() => {
    const focusSearch = (event: globalThis.KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      if (window.matchMedia(PHONE).matches) void navigate({ to: "/buscar", search: { q: "" } });
      else search.current?.focus();
    };
    document.addEventListener("keydown", focusSearch);
    return () => document.removeEventListener("keydown", focusSearch);
  }, [navigate]);

  const alerts = nav.statuses["alertas"];
  const alertCount = alerts && "count" in alerts ? alerts.count : 0;
  const alertText = alerts ? `Alertas: ${alerts.text}` : "Alertas";

  return (
    <div className="nc-app-shell nc-public nc-frame">
      <a href="#contenido" className="nc-skip-link">
        Saltar al contenido
      </a>
      {hydrated && navigating && <div className="nc-loading-bar" aria-hidden="true" />}
      <p className="sr-only" role="status">
        {announced}
      </p>

      <div
        id="nc-navegacion"
        className={`nc-side${open ? " is-open" : ""}`}
        {...(open
          ? { role: "dialog", "aria-modal": true, "aria-label": "Menú", onKeyDown: keepFocusInside }
          : { role: "complementary", "aria-label": "Menú lateral" })}
        onTouchStart={({ touches }) => {
          const finger = touches[0];
          touch.current = finger ? { x: finger.clientX, y: finger.clientY } : null;
        }}
        onTouchEnd={({ changedTouches }) => {
          const finger = changedTouches[0];
          const from = touch.current;
          if (!open || !from || !finger) return;
          const moved = finger.clientX - from.x;
          if (moved < -60 && Math.abs(finger.clientY - from.y) < 45) close();
        }}
      >
        <div className="nc-side-top">
          <Brand onClick={close} />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="nc-side-close"
            ref={closeButton}
            aria-label="Cerrar navegación"
            onClick={close}
          >
            <X />
          </Button>
        </div>
        <div className="nc-side-scroll" {...handlers}>
          <SearchForm
            label="Desde el menú"
            className="nc-global-search nc-side-search"
            onDone={close}
          >
            <Search aria-hidden="true" />
            <input
              name="q"
              type="search"
              aria-label="Buscar desde el menú"
              placeholder="Buscar en tu ciudad"
            />
          </SearchForm>
          <DistrictPicker label="Distrito" />
          <SideNav nav={nav} onNavigate={close} />
          <Link
            to="/explorar"
            className="nc-side-all"
            data-tip="Ver todas las categorías"
            activeProps={{}}
            onClick={close}
          >
            <span className="nc-side-label">Ver todas las categorías</span>
            <ArrowRight aria-hidden="true" />
          </Link>
        </div>
        <div className="nc-side-foot" {...handlers}>
          <Link to="/reportar" className="nc-side-report" data-tip="Reportar" onClick={close}>
            <Plus aria-hidden="true" />
            <span className="nc-side-label">Reportar</span>
          </Link>
          <button
            type="button"
            className="nc-side-toggle"
            data-tip={collapsed ? "Ampliar menú" : "Contraer menú"}
            aria-expanded={!collapsed}
            aria-controls="nc-navegacion"
            aria-label={collapsed ? "Ampliar menú" : "Contraer menú"}
            onClick={() => setMenuCollapsed(!collapsed)}
          >
            {collapsed ? (
              <PanelLeftOpen aria-hidden="true" />
            ) : (
              <PanelLeftClose aria-hidden="true" />
            )}
            <span className="nc-side-label" aria-hidden="true">
              Contraer
            </span>
          </button>
        </div>
      </div>
      <div className="nc-side-scrim" onClick={close} aria-hidden="true" />
      {tip}

      <div className="nc-frame-body">
        <header className="nc-top" inert={open}>
          <Brand />
          <SearchForm label="Toda la web" className="nc-global-search">
            <Search aria-hidden="true" />
            <input
              ref={search}
              name="q"
              type="search"
              aria-label="Buscar en NexoCiudad"
              aria-keyshortcuts="Control+K Meta+K"
              placeholder="Buscar en tu ciudad"
            />
            <kbd>Ctrl K</kbd>
          </SearchForm>
          <div className="nc-top-actions">
            <Preferences />
            <Link to="/buscar" search={{ q: "" }} className="nc-top-icon nc-top-search">
              <Search aria-hidden="true" />
              <span className="sr-only">Buscar</span>
            </Link>
            <Link
              to="/categoria/$slug"
              params={{ slug: "alertas" }}
              className={`nc-top-icon nc-top-alerts${alertCount ? " is-on" : ""}`}
              aria-label={alertText}
              title={alertText}
            >
              <Siren aria-hidden="true" />
              {alertCount > 0 && <CountBadge count={alertCount} />}
            </Link>
            <Button asChild className="nc-report-button">
              <Link to="/reportar">
                <Plus />
                Reportar
              </Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="nc-top-menu"
              ref={openButton}
              aria-label="Abrir navegación"
              aria-expanded={open}
              aria-controls="nc-navegacion"
              onClick={() => setOpen(true)}
            >
              <Menu />
            </Button>
          </div>
        </header>
        <main className="nc-main" id="contenido" tabIndex={-1} inert={open} ref={main}>
          {children}
          <SiteFooter />
        </main>
      </div>

      <WhatsappFloat hidden={open} />

      <nav className="nc-bottom-nav" aria-label="Navegación móvil" inert={open}>
        <Link to="/" activeOptions={{ exact: true }} activeProps={{ className: "is-active" }}>
          <Home aria-hidden="true" />
          <span>Inicio</span>
        </Link>
        <Link
          to="/categoria/$slug"
          params={{ slug: "alertas" }}
          activeProps={{ className: "is-active" }}
        >
          <Siren aria-hidden="true" />
          <span>Alertas</span>
          {alertCount > 0 && (
            <>
              <CountBadge count={alertCount} />
              <span className="sr-only">, {alerts?.text}</span>
            </>
          )}
        </Link>
        <Link to="/mapa" activeProps={{ className: "is-active" }}>
          <MapIcon aria-hidden="true" />
          <span>Mapa</span>
        </Link>
        <Link to="/agenda" activeProps={{ className: "is-active" }}>
          <CalendarClock aria-hidden="true" />
          <span>Agenda</span>
        </Link>
        <Link to="/reportar" className="nc-bottom-report" activeProps={{ className: "is-active" }}>
          <Plus aria-hidden="true" />
          <span>Reportar</span>
        </Link>
      </nav>
    </div>
  );
}
