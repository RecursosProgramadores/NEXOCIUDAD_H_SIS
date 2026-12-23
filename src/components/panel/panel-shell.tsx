import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Globe, LogOut, PanelLeftOpen, UserRound, WifiOff, X } from "lucide-react";

import { BrandName, NexoMark } from "@/components/nexociudad/shared";
import { useRailTip } from "@/components/nexociudad/side-nav";
import { Toaster } from "@/components/ui/sonner";
import { useMobileMenu } from "@/hooks/use-mobile-menu";
import { entryAt, environment, navFor } from "@/lib/panel/navigation";
import { useNavMarks } from "@/lib/panel/nav-counts";
import { roleLabel, type Access } from "@/lib/panel/session";
import { setPanelCollapsed, usePanelCollapsed, usePanelFavorites } from "@/lib/preferences";

import { ModuleSearch } from "./module-search";
import { PanelHeader } from "./panel-header";
import { PanelNav } from "./panel-nav";
import { ThemeToggle } from "./theme";

const isPhone = () => window.matchMedia("(max-width: 680px)").matches;

export function PanelShell({
  access,
  offline,
  onSignOut,
  children,
}: {
  access: Access;
  offline: boolean;
  onSignOut: () => Promise<void>;
  children: ReactNode;
}) {
  const { open, setOpen, openButton, closeButton } = useMobileMenu();
  const collapsed = usePanelCollapsed();
  const { handlers, tip } = useRailTip(() => collapsed && !isPhone());
  const [searching, setSearching] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { marks, failed, retry } = useNavMarks(access.roles);
  const entry = useRouterState({
    select: ({ location }) =>
      entryAt(location.pathname, location.search as Record<string, unknown>),
  });
  const favoriteIds = usePanelFavorites();
  const groups = navFor(access.roles);
  const entries = groups.flatMap((group) => group.items);
  const favorites = favoriteIds.flatMap((id) => entries.find((item) => item.id === id) ?? []);
  const canSearch = entries.length > 0;

  const close = useCallback(() => setOpen(false), [setOpen]);
  const signOut = () => {
    setLeaving(true);
    void onSignOut().finally(() => setLeaving(false));
  };

  useEffect(() => {
    if (!canSearch) return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        close();
        setSearching(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [canSearch, close]);

  // La X contrae el menú en escritorio y lo cierra en el teléfono.
  const railLabel = open ? "Cerrar menú" : collapsed ? "Ampliar menú" : "Contraer menú";
  const onRail = () => (open ? close() : setPanelCollapsed(!collapsed));

  return (
    <div className="nc-app-shell nc-panel nc-pframe" data-rail={collapsed}>
      <a href="#contenido" className="nc-skip-link">
        Saltar al contenido
      </a>
      <aside
        id="nc-panel-navegacion"
        className={`nc-pside${open ? " is-open" : ""}`}
        aria-label="Menú del panel"
      >
        <div className="nc-pside-top" {...handlers}>
          <Link to="/panel" className="nc-brand" aria-label="NexoCiudad, resumen del panel">
            <span className="nc-brand-mark">
              <NexoMark />
            </span>
            <BrandName />
          </Link>
          <button
            type="button"
            ref={closeButton}
            className="nc-pclose"
            aria-label={railLabel}
            aria-expanded={open || !collapsed}
            aria-controls="nc-panel-navegacion"
            data-tip={railLabel}
            data-hint={railLabel}
            onClick={onRail}
          >
            {collapsed && !open ? <PanelLeftOpen aria-hidden="true" /> : <X aria-hidden="true" />}
          </button>
        </div>
        <div className="nc-pside-body" {...handlers}>
          <PanelNav
            groups={groups}
            favorites={favorites}
            current={entry}
            marks={marks}
            failed={failed}
            onRetry={retry}
            onNavigate={close}
          />
        </div>
        <div className="nc-pside-foot" {...handlers}>
          <div className="nc-pside-account">
            <div>
              <p>
                <strong>{access.displayName}</strong>
                <small>
                  {roleLabel(access)} · {environment}
                </small>
              </p>
              <ThemeToggle />
            </div>
            <Link to="/panel/perfil" className="nc-plink" activeProps={{}} onClick={close}>
              <UserRound aria-hidden="true" />
              Mi perfil
            </Link>
            <button type="button" className="nc-plink" disabled={leaving} onClick={signOut}>
              <LogOut aria-hidden="true" />
              Cerrar sesión
            </button>
          </div>
          <Link to="/" className="nc-plink" data-tip="Ver la web pública" onClick={close}>
            <Globe aria-hidden="true" />
            <span className="nc-plabel">Ver la web pública</span>
          </Link>
        </div>
      </aside>
      <div className="nc-pscrim" onClick={close} aria-hidden="true" />
      {tip}

      <div className="nc-pbody">
        <PanelHeader
          access={access}
          offline={offline}
          entry={entry && entries.includes(entry) ? entry : undefined}
          favorite={entry !== undefined && favoriteIds.includes(entry.id)}
          groups={groups}
          marks={marks}
          collapsed={collapsed}
          menuOpen={open}
          openButton={openButton}
          leaving={leaving}
          onOpenMenu={() => setOpen(true)}
          onToggleRail={() => setPanelCollapsed(!collapsed)}
          onSearch={() => setSearching(true)}
          onSignOut={signOut}
        />
        <main className="nc-main" id="contenido" tabIndex={-1} inert={open}>
          {offline && (
            <p className="nc-panel-stale nc-panel-stale--top" role="alert">
              <WifiOff aria-hidden="true" />
              Sin conexión con NexoCiudad. Los datos pueden estar desactualizados.
            </p>
          )}
          {children}
        </main>
      </div>
      {searching && (
        <ModuleSearch groups={groups} marks={marks} onClose={() => setSearching(false)} />
      )}
      <Toaster position="bottom-right" />
    </div>
  );
}
