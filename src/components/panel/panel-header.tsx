import { useState, type ReactNode, type RefObject } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Star,
  UserRound,
  WifiOff,
} from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { environment, groupOfEntry, type NavEntry, type NavGroup } from "@/lib/panel/navigation";
import { todoTotal, type NavMarks } from "@/lib/panel/nav-counts";
import { roleLabel, type Access } from "@/lib/panel/session";
import { togglePanelFavorite } from "@/lib/preferences";

import { CountPill } from "./panel-nav";
import { ThemeToggle } from "./theme";

/** Título de la página abierta, sin el nombre del sitio. */
const usePageTitle = () =>
  useRouterState({
    select: ({ matches }) => {
      const titles = matches.flatMap(({ meta }) => meta ?? []).flatMap((tag) => tag?.title ?? []);
      return titles.at(-1)?.split(" | ")[0];
    },
  });

/** Dónde se está: Panel › grupo › módulo › ficha. */
function Crumbs({ entry }: { entry: NavEntry | undefined }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const title = usePageTitle();
  const inside = entry !== undefined && pathname.replace(/\/+$/, "") !== entry.to;
  const group = entry && groupOfEntry(entry.id);
  const steps: { key: string; className?: string; body: ReactNode }[] = [];
  if (entry?.to !== "/panel") steps.push({ key: "panel", body: <Link to="/panel">Panel</Link> });
  if (group) steps.push({ key: "grupo", className: "nc-crumb-group", body: group.label });
  if (inside) {
    steps.push({ key: "modulo", body: <Link to={entry.to}>{entry.label}</Link> });
  }
  const here = inside ? title : (entry?.label ?? title);
  return (
    <nav className="nc-crumbs" aria-label="Ruta de navegación">
      <ol>
        {steps.map(({ key, className, body }) => (
          <li key={key} className={className}>
            {body}
            <ChevronRight aria-hidden="true" />
          </li>
        ))}
        <li aria-current="page">{here}</li>
      </ol>
    </nav>
  );
}

function Pending({ groups, marks }: { groups: NavGroup[]; marks: NavMarks }) {
  const [open, setOpen] = useState(false);
  const items = groups
    .flatMap((group) => group.items)
    .flatMap((entry) =>
      (marks[entry.id] ?? [])
        .filter(({ tone }) => tone === "todo")
        .map((mark) => ({ entry, mark })),
    );
  const total = todoTotal(
    groups.flatMap((group) => group.items).map(({ id }) => id),
    marks,
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="nc-pbutton"
          aria-label={total ? `Por atender: ${total}` : "Nada por atender"}
          data-hint="Por atender"
        >
          <Bell aria-hidden="true" />
          {total > 0 && <CountPill count={total} tone="todo" />}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="nc-ptodo" aria-label="Por atender">
        <h2>Por atender</h2>
        {items.length === 0 ? (
          <p>No hay nada pendiente en tus módulos.</p>
        ) : (
          <ul>
            {items.map(({ entry, mark }) => {
              const Icon = entry.icon;
              return (
                <li key={`${entry.id}-${mark.text}`}>
                  <Link
                    to={entry.to}
                    search={(mark.search ?? {}) as never}
                    onClick={() => setOpen(false)}
                  >
                    <Icon aria-hidden="true" />
                    <span>{entry.label}</span>
                    <small>{mark.text}</small>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}

export function PanelHeader({
  access,
  offline,
  entry,
  favorite,
  groups,
  marks,
  collapsed,
  menuOpen,
  openButton,
  leaving,
  onOpenMenu,
  onToggleRail,
  onSearch,
  onSignOut,
}: {
  access: Access;
  offline: boolean;
  entry: NavEntry | undefined;
  favorite: boolean;
  groups: NavGroup[];
  marks: NavMarks;
  collapsed: boolean;
  menuOpen: boolean;
  openButton: RefObject<HTMLButtonElement | null>;
  leaving: boolean;
  onOpenMenu: () => void;
  onToggleRail: () => void;
  onSearch: () => void;
  onSignOut: () => void;
}) {
  const railLabel = collapsed ? "Ampliar menú" : "Contraer menú";
  const starLabel = favorite ? "Quitar de favoritos" : "Añadir a favoritos";
  return (
    <header className="nc-ptop" inert={menuOpen}>
      <button
        type="button"
        ref={openButton}
        className="nc-pbutton nc-ptop-menu"
        aria-label="Abrir menú"
        aria-expanded={menuOpen}
        aria-controls="nc-panel-navegacion"
        onClick={onOpenMenu}
      >
        <Menu aria-hidden="true" />
      </button>
      <button
        type="button"
        className="nc-pbutton nc-ptop-rail"
        aria-label={railLabel}
        aria-expanded={!collapsed}
        aria-controls="nc-panel-navegacion"
        data-hint={railLabel}
        onClick={onToggleRail}
      >
        {collapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
      </button>
      <div className="nc-ptop-here">
        <Crumbs entry={entry} />
        {entry && (
          <button
            type="button"
            className="nc-pbutton nc-pstar"
            aria-pressed={favorite}
            aria-label={`${entry.label}: favorito`}
            data-hint={starLabel}
            onClick={() => togglePanelFavorite(entry.id)}
          >
            <Star aria-hidden="true" />
          </button>
        )}
      </div>
      {groups.length > 0 && (
        <button
          type="button"
          className="nc-pbutton nc-ptop-search"
          aria-keyshortcuts="Control+K Meta+K"
          onClick={onSearch}
        >
          <Search aria-hidden="true" />
          <span>Buscar módulo</span>
          <kbd aria-hidden="true">Ctrl K</kbd>
        </button>
      )}
      <p
        className={`nc-psession${offline ? " is-off" : ""}`}
        title="Los cambios afectan a la base de datos real"
      >
        {offline ? <WifiOff aria-hidden="true" /> : <i aria-hidden="true" />}
        <span>
          {offline ? "Sin conexión" : "Sesión activa"}
          <small>{environment} · base real</small>
        </span>
      </p>
      <ThemeToggle />
      {groups.length > 0 && <Pending groups={groups} marks={marks} />}
      <Link to="/panel/perfil" className="nc-paccount" title="Mi perfil">
        <UserRound aria-hidden="true" />
        <span>
          <strong>{access.displayName}</strong>
          <small>{roleLabel(access)}</small>
        </span>
      </Link>
      <button
        type="button"
        className="nc-pbutton nc-psignout"
        aria-label="Cerrar sesión"
        data-hint="Cerrar sesión"
        disabled={leaving}
        onClick={onSignOut}
      >
        <LogOut aria-hidden="true" />
      </button>
    </header>
  );
}
