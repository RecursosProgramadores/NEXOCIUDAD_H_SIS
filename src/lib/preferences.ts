// Preferencias de navegación. Se guardan solo en el navegador; nunca se envían a la base.
import { useMemo, useSyncExternalStore } from "react";

const MENU = "nexociudad:menu";
const MOTION = "nexociudad:animaciones";
const SEEN = "nexociudad:visto";
const PANEL_MENU = "nexociudad:panel-menu";
const PANEL_GROUPS = "nexociudad:panel-grupos";
const PANEL_FAVORITES = "nexociudad:panel-favoritos";
const PANEL_THEME = "nexociudad:panel-tema";
const RAIL_BY_DEFAULT = "(max-width: 1023px)";

const DARK_SYSTEM = "(prefers-color-scheme: dark)";

const listeners = new Set<() => void>();
// Respaldo si el navegador no permite guardar.
const memory = new Map<string, string>();

function read(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return memory.get(key) ?? "";
  }
}

function write(key: string, value: string) {
  memory.set(key, value);
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Vale mientras la página siga abierta.
  }
  applyPreferences();
  listeners.forEach((listener) => listener());
}

const collapsedIn = (key: string) => () =>
  read(key) ? read(key) === "contraido" : window.matchMedia(RAIL_BY_DEFAULT).matches;
const isCollapsed = collapsedIn(MENU);
const isPanelCollapsed = collapsedIn(PANEL_MENU);
/** Sin elección previa, el panel es claro. */
export type PanelTheme = "claro" | "oscuro" | "sistema";
const panelTheme = (): PanelTheme => {
  const saved = read(PANEL_THEME);
  return saved === "oscuro" || saved === "sistema" ? saved : "claro";
};
const isPanelDark = () =>
  panelTheme() === "oscuro" ||
  (panelTheme() === "sistema" && window.matchMedia(DARK_SYSTEM).matches);
const wantsLessMotion = () => read(MOTION) === "reducir";

/** Pasa las preferencias a `<html>`, de donde las leen los estilos. */
export function applyPreferences() {
  const { dataset } = document.documentElement;
  dataset["menu"] = isCollapsed() ? "contraido" : "abierto";
  if (wantsLessMotion()) dataset["motion"] = "reducir";
  else delete dataset["motion"];
  // La web pública es siempre clara: el modo oscuro es solo del panel.
  if (/^\/panel(\/|$)/.test(window.location.pathname))
    dataset["theme"] = isPanelDark() ? "oscuro" : "claro";
  else delete dataset["theme"];
}

/** Lo mismo antes de pintar la página, para que ni el ancho del menú ni el color salten a la vista. */
export const bootScript = `(function(d){var m="",a="",t="";try{m=localStorage.getItem("${MENU}")||"";a=localStorage.getItem("${MOTION}")||"";t=localStorage.getItem("${PANEL_THEME}")||""}catch(e){}d.menu=m||(matchMedia("${RAIL_BY_DEFAULT}").matches?"contraido":"abierto");if(a==="reducir")d.motion=a;if(/^\\/panel(\\/|$)/.test(location.pathname))d.theme=t==="oscuro"||(t==="sistema"&&matchMedia("${DARK_SYSTEM}").matches)?"oscuro":"claro"})(document.documentElement.dataset)`;

function subscribe(listener: () => void) {
  const queries = [RAIL_BY_DEFAULT, DARK_SYSTEM].map((query) => window.matchMedia(query));
  const onChange = () => {
    applyPreferences();
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onChange);
  queries.forEach((query) => query.addEventListener("change", onChange));
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onChange);
    queries.forEach((query) => query.removeEventListener("change", onChange));
  };
}

export const useMenuCollapsed = () => useSyncExternalStore(subscribe, isCollapsed, () => false);
export const setMenuCollapsed = (collapsed: boolean) =>
  write(MENU, collapsed ? "contraido" : "abierto");

/** El menú del panel recuerda su ancho aparte del de la web. */
export const usePanelCollapsed = () =>
  useSyncExternalStore(subscribe, isPanelCollapsed, () => false);
export const setPanelCollapsed = (collapsed: boolean) =>
  write(PANEL_MENU, collapsed ? "contraido" : "abierto");

export const usePanelTheme = () =>
  useSyncExternalStore<PanelTheme>(subscribe, panelTheme, () => "claro");
export const usePanelDark = () => useSyncExternalStore(subscribe, isPanelDark, () => false);
export const setPanelTheme = (theme: PanelTheme) => write(PANEL_THEME, theme);

const toList = (text: string) => text.split(",").filter(Boolean);

/** Grupos del menú del panel que se dejaron abiertos. Sin elección previa, `undefined`. */
export const readPanelGroups = (): string[] | undefined => {
  const text = read(PANEL_GROUPS);
  return text ? toList(text).filter((id) => id !== "-") : undefined;
};
export const savePanelGroups = (ids: string[]) => write(PANEL_GROUPS, ids.join(",") || "-");

/** Módulos marcados como favoritos en este navegador. */
export function usePanelFavorites(): string[] {
  const text = useSyncExternalStore(
    subscribe,
    () => read(PANEL_FAVORITES),
    () => "",
  );
  return useMemo(() => toList(text), [text]);
}
export function togglePanelFavorite(id: string) {
  const ids = toList(read(PANEL_FAVORITES));
  write(
    PANEL_FAVORITES,
    (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]).join(","),
  );
}

export const useLessMotion = () => useSyncExternalStore(subscribe, wantsLessMotion, () => false);
export const setLessMotion = (less: boolean) => write(MOTION, less ? "reducir" : "");

/** La preferencia de la web o la del sistema. */
export const prefersLessMotion = () =>
  wantsLessMotion() || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function parseSeen(text: string): Record<string, number> {
  try {
    const value: unknown = JSON.parse(text || "{}");
    if (typeof value !== "object" || value === null) return {};
    return Object.fromEntries(
      Object.entries(value).filter((entry): entry is [string, number] => Number.isFinite(entry[1])),
    );
  } catch {
    return {};
  }
}

/** Cuándo se abrió cada sección: quita «Nuevo» de lo que ya se vio. */
export function useSeen() {
  const text = useSyncExternalStore(
    subscribe,
    () => read(SEEN),
    () => "",
  );
  return useMemo(() => parseSeen(text), [text]);
}
export const markSeen = (slug: string, now = Date.now()) =>
  write(SEEN, JSON.stringify({ ...parseSeen(read(SEEN)), [slug]: now }));
