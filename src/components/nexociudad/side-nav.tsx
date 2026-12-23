import { useEffect, useId, useRef, useState, type FocusEvent, type PointerEvent } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { CalendarClock, ChevronDown, Compass, Home, Map as MapIcon } from "lucide-react";

import {
  countedKeys,
  groupOf,
  visibleGroups,
  type NavGroup,
  type NavItem,
  type NavStatus,
} from "@/lib/navigation";
import { CategoryIcon, useCatalogs } from "./shared";
import type { NavState } from "./use-nav-status";

const pageIcons = { "/": Home, "/explorar": Compass, "/mapa": MapIcon, "/agenda": CalendarClock };

const shown = (count: number) => (count > 99 ? "99+" : String(count));

/** El número se vuelve a dibujar al cambiar, para que el cambio se note. */
export function CountBadge({ count, className = "" }: { count: number; className?: string }) {
  return (
    <span key={count} className={`nc-count ${className}`} aria-hidden="true">
      {shown(count)}
    </span>
  );
}

function StatusMark({ status }: { status: NavStatus }) {
  return (
    <>
      {"count" in status ? (
        <CountBadge count={status.count} />
      ) : status.tag === "live" ? (
        <span className="nc-side-tag is-live" aria-hidden="true">
          En vivo
        </span>
      ) : (
        <span className="nc-side-tag is-new" aria-hidden="true">
          Nuevo
        </span>
      )}
      <span className="sr-only">, {status.text}</span>
    </>
  );
}

function SideLink({
  item,
  icon,
  status,
  pending,
  onNavigate,
}: {
  item: NavItem;
  icon: string | undefined;
  status: NavStatus | undefined;
  pending: boolean;
  onNavigate: () => void;
}) {
  const PageIcon = "to" in item ? pageIcons[item.to] : null;
  const common = {
    onClick: onNavigate,
    className: "nc-side-link",
    activeProps: { className: "nc-side-link is-active" },
    "data-tip": status ? `${item.label}: ${status.text}` : item.label,
  };
  const body = (
    <>
      {PageIcon ? <PageIcon aria-hidden="true" /> : <CategoryIcon name={icon ?? ""} />}
      <span className="nc-side-label">{item.label}</span>
      {status ? (
        <StatusMark status={status} />
      ) : (
        pending && countedKeys.includes(item.key) && <span className="nc-side-wait" />
      )}
    </>
  );
  return "slug" in item ? (
    <Link to="/categoria/$slug" params={{ slug: item.slug }} {...common}>
      {body}
    </Link>
  ) : (
    <Link to={item.to} activeOptions={{ exact: item.to === "/" }} {...common}>
      {body}
    </Link>
  );
}

function Group({
  group,
  open,
  onToggle,
  nav,
  onNavigate,
}: {
  group: NavGroup;
  open: boolean;
  onToggle: () => void;
  nav: NavState;
  onNavigate: () => void;
}) {
  const id = useId();
  const { getCategory } = useCatalogs();
  const total = group.items.reduce((sum, { key }) => {
    const status = nav.statuses[key];
    return sum + (status && "count" in status ? status.count : 0);
  }, 0);
  return (
    <div className="nc-side-group">
      <button
        type="button"
        id={`${id}-boton`}
        className="nc-side-title"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
      >
        {group.label}
        {!open && total > 0 && (
          <>
            <CountBadge count={total} />
            <span className="sr-only">
              , {total} {total === 1 ? "novedad" : "novedades"}
            </span>
          </>
        )}
        <ChevronDown aria-hidden="true" />
      </button>
      <div id={id} className={`nc-side-panel${open ? " is-open" : ""}`}>
        <ul aria-labelledby={`${id}-boton`}>
          {group.items.map((item) => (
            <li key={item.key}>
              <SideLink
                item={item}
                icon={"slug" in item ? getCategory(item.slug)?.icon : undefined}
                status={nav.statuses[item.key]}
                pending={nav.pending}
                onNavigate={onNavigate}
              />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function SideNav({ nav, onNavigate }: { nav: NavState; onNavigate: () => void }) {
  const { categories } = useCatalogs();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const current = groupOf(pathname);
  const [open, setOpen] = useState<string[]>(["descubre", "informacion"]);
  // La sección en la que se está siempre queda a la vista.
  const [followed, setFollowed] = useState<string>();
  if (current !== followed) {
    setFollowed(current);
    if (current && !open.includes(current)) setOpen([...open, current]);
  }
  return (
    <nav aria-label="Navegación principal" className="nc-side-nav">
      {visibleGroups(categories.map(({ slug }) => slug)).map((group) => (
        <Group
          key={group.id}
          group={group}
          open={open.includes(group.id)}
          onToggle={() =>
            setOpen((ids) =>
              ids.includes(group.id) ? ids.filter((id) => id !== group.id) : [...ids, group.id],
            )
          }
          nav={nav}
          onNavigate={onNavigate}
        />
      ))}
      {nav.failed && (
        <p className="nc-side-error" role="status">
          No pudimos actualizar los avisos.{" "}
          <button type="button" onClick={nav.retry}>
            Reintentar
          </button>
        </p>
      )}
    </nav>
  );
}

const isRail = () =>
  document.documentElement.dataset["menu"] === "contraido" &&
  !window.matchMedia("(max-width: 680px)").matches;

/**
 * Nombre de cada icono con el menú contraído. Sale con el ratón y con el teclado, se queda si el
 * puntero pasa por encima y se cierra con Escape. Es solo visual: el enlace ya lleva su nombre.
 */
export function useRailTip(rail = isRail) {
  const [tip, setTip] = useState<{ text: string; top: number } | null>(null);
  const timer = useRef<number>(undefined);
  const hide = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setTip(null), 120);
  };
  const show = (target: EventTarget) => {
    const element = (target as Element).closest<HTMLElement>("[data-tip]");
    if (!element || !rail()) return hide();
    window.clearTimeout(timer.current);
    const box = element.getBoundingClientRect();
    setTip({ text: element.dataset["tip"] ?? "", top: box.top + box.height / 2 });
  };
  const visible = tip !== null;
  useEffect(() => {
    if (!visible) return;
    const close = (event: Event) => {
      if (!(event instanceof KeyboardEvent) || event.key === "Escape") setTip(null);
    };
    document.addEventListener("keydown", close);
    document.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("scroll", close, true);
    };
  }, [visible]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return {
    handlers: {
      onPointerOver: (event: PointerEvent) => {
        if (event.pointerType !== "touch") show(event.target);
      },
      onPointerLeave: hide,
      onFocus: (event: FocusEvent) => show(event.target),
      onBlur: hide,
      onClick: () => setTip(null),
    },
    tip: tip && (
      <div
        className="nc-side-tip"
        role="tooltip"
        style={{ top: tip.top }}
        onPointerEnter={() => window.clearTimeout(timer.current)}
        onPointerLeave={hide}
      >
        {tip.text}
      </div>
    ),
  };
}
