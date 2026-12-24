import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, Star } from "lucide-react";

import { groupOfEntry, type NavEntry, type NavGroup } from "@/lib/panel/navigation";
import { marksText, todoTotal, type NavMark, type NavMarks } from "@/lib/panel/nav-counts";
import { readPanelGroups, savePanelGroups } from "@/lib/preferences";

export function CountPill({ count, tone }: Pick<NavMark, "count" | "tone">) {
  return (
    <span className={`nc-pcount is-${tone}`} aria-hidden="true">
      {count > 99 ? "99+" : count}
    </span>
  );
}

function ModuleLink({
  entry,
  marks = [],
  current,
  shortcut = false,
  onNavigate,
}: {
  entry: NavEntry;
  marks?: NavMark[] | undefined;
  current: boolean;
  shortcut?: boolean;
  onNavigate: () => void;
}) {
  const Icon = entry.icon;
  const [first] = marks;
  return (
    <Link
      to={entry.to}
      search={(entry.search ?? {}) as never}
      // La ruta activa la decide `entryAt`: también vale en las fichas y con filtros puestos.
      activeOptions={{ exact: true, includeSearch: true }}
      activeProps={{}}
      aria-current={current ? "page" : undefined}
      className={`nc-plink${current ? (shortcut ? " is-here" : " is-active") : ""}`}
      data-tip={first ? `${entry.label}: ${marksText(marks)}` : entry.label}
      onClick={onNavigate}
    >
      <Icon aria-hidden="true" />
      <span className="nc-plabel">{entry.label}</span>
      {first && (
        <>
          <CountPill {...first} />
          <span className="sr-only">, {marksText(marks)}</span>
        </>
      )}
    </Link>
  );
}

function Group({
  group,
  open,
  onToggle,
  children,
  todo,
}: {
  group: NavGroup;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  /** Lo que espera dentro, para no perderlo de vista con el grupo cerrado. */
  todo: number;
}) {
  const id = useId();
  return (
    <div className="nc-pgroup">
      <button
        type="button"
        id={`${id}-boton`}
        className="nc-pgroup-title"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
      >
        {group.label}
        {!open && todo > 0 && (
          <>
            <CountPill count={todo} tone="todo" />
            <span className="sr-only">, {todo} por atender</span>
          </>
        )}
        <ChevronDown aria-hidden="true" />
      </button>
      <div id={id} className={`nc-pgroup-panel${open ? " is-open" : ""}`}>
        <ul aria-labelledby={`${id}-boton`}>{children}</ul>
      </div>
    </div>
  );
}

const SCROLL = "nexociudad:panel-scroll";

export function PanelNav({
  groups,
  favorites,
  current,
  marks,
  failed,
  onRetry,
  onNavigate,
}: {
  groups: NavGroup[];
  favorites: NavEntry[];
  current: NavEntry | undefined;
  marks: NavMarks;
  failed: boolean;
  onRetry: () => void;
  onNavigate: () => void;
}) {
  const nav = useRef<HTMLElement>(null);
  const here = current && groupOfEntry(current.id)?.id;
  const [open, setOpen] = useState(() => readPanelGroups() ?? ["operacion"]);
  // La sección en la que se está siempre queda a la vista.
  const [followed, setFollowed] = useState<string>();
  if (here !== followed) {
    setFollowed(here);
    if (here && !open.includes(here)) setOpen([...open, here]);
  }
  const toggle = (id: string) => {
    const next = open.includes(id) ? open.filter((other) => other !== id) : [...open, id];
    setOpen(next);
    savePanelGroups(next);
  };

  // Al recargar, la lista vuelve a donde estaba; la primera vez, al módulo abierto.
  useEffect(() => {
    const list = nav.current;
    if (!list) return;
    let saved: string | null = null;
    try {
      saved = sessionStorage.getItem(SCROLL);
    } catch {
      // Sin almacenamiento se empieza por el módulo abierto.
    }
    if (saved) list.scrollTop = Number(saved);
    else list.querySelector(".is-active")?.scrollIntoView?.({ block: "nearest" });
    const save = () => {
      try {
        sessionStorage.setItem(SCROLL, String(Math.round(list.scrollTop)));
      } catch {
        // Vale mientras la página siga abierta.
      }
    };
    list.addEventListener("scroll", save, { passive: true });
    return () => list.removeEventListener("scroll", save);
  }, []);

  const link = (entry: NavEntry, shortcut = false) => (
    <li key={entry.id}>
      <ModuleLink
        entry={entry}
        marks={marks[entry.id]}
        current={entry === current}
        shortcut={shortcut}
        onNavigate={onNavigate}
      />
    </li>
  );
  return (
    <nav ref={nav} className="nc-pnav" aria-label="Navegación del panel">
      {favorites.length > 0 && (
        <div className="nc-pgroup">
          <p className="nc-pgroup-title" id="nc-panel-favoritos">
            <Star aria-hidden="true" />
            Favoritos
          </p>
          <ul aria-labelledby="nc-panel-favoritos">
            {favorites.map((entry) => link(entry, true))}
          </ul>
        </div>
      )}
      {groups.map((group) => (
        <Group
          key={group.id}
          group={group}
          open={open.includes(group.id)}
          onToggle={() => toggle(group.id)}
          todo={todoTotal(
            group.items.map(({ id }) => id),
            marks,
          )}
        >
          {group.items.map((entry) => link(entry))}
        </Group>
      ))}
      {failed && (
        <p className="nc-pnav-error" role="status">
          No pudimos actualizar los avisos.{" "}
          <button type="button" onClick={onRetry}>
            Reintentar
          </button>
        </p>
      )}
    </nav>
  );
}
