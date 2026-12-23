// Medición de visitas. Nada se carga ni se envía sin permiso de la persona.
// Nunca se envían nombres, teléfonos, correos, textos de reportes ni palabras buscadas.
import { useSyncExternalStore } from "react";

const env = import.meta.env;
const id = (value: unknown, shape: RegExp) => {
  const text = String(value ?? "").trim();
  return shape.test(text) ? text : "";
};
/** Son identificadores públicos. Vacíos, NexoCiudad no mide nada ni pregunta nada. */
export const analyticsIds = {
  gtm: id(env["VITE_GTM_ID"], /^GTM-[A-Z0-9]+$/),
  ga: id(env["VITE_GA_MEASUREMENT_ID"], /^G-[A-Z0-9]+$/),
  clarity: id(env["VITE_CLARITY_ID"], /^[a-z0-9]+$/),
};
export const measures = () => Object.values(analyticsIds).some(Boolean);

/** El panel y el seguimiento no se miden nunca: su dirección o su contenido son privados. */
export const isPrivatePath = (path: string) => /^\/(panel|seguimiento)(\/|$)/.test(path);

export type Choice = "si" | "no" | "";
const KEY = "nexociudad:medicion";
const listeners = new Set<() => void>();
let memory: Choice = "";

function read(): Choice {
  try {
    const saved = window.localStorage.getItem(KEY);
    return saved === "si" || saved === "no" ? saved : "";
  } catch {
    return memory;
  }
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
/** El servidor no conoce la decisión: `undefined` evita que el aviso parpadee al cargar. */
export const useChoice = () =>
  useSyncExternalStore<Choice | undefined>(subscribe, read, () => undefined);

type Analytics = Window & {
  dataLayer?: unknown[];
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
};
const view = () => window as unknown as Analytics;
let started = false;

function load(src: string) {
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  document.head.append(script);
}
// Google exige el objeto `arguments`, no una lista.
function gtag(..._args: unknown[]) {
  // eslint-disable-next-line prefer-rest-params
  view().dataLayer!.push(arguments);
}

/** Carga los servicios configurados. Solo tras aceptar y fuera de las páginas privadas. */
export function startAnalytics(path: string) {
  if (started || read() !== "si" || !measures() || isPrivatePath(path)) return;
  started = true;
  const { gtm, ga, clarity } = analyticsIds;
  if (gtm || ga) {
    view().dataLayer = view().dataLayer ?? [];
    gtag("consent", "default", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "granted",
    });
    if (gtm) {
      // Con Tag Manager, Analytics se configura dentro del contenedor: cargar los dos duplicaría.
      view().dataLayer!.push({ "gtm.start": Date.now(), event: "gtm.js" });
      load(`https://www.googletagmanager.com/gtm.js?id=${gtm}`);
    } else {
      gtag("js", new Date());
      gtag("config", ga, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_location: window.location.origin + path,
        page_referrer: "",
      });
      load(`https://www.googletagmanager.com/gtag/js?id=${ga}`);
    }
  }
  if (clarity) {
    const queue = ((...args: unknown[]) => {
      (queue.q = queue.q ?? []).push(args);
    }) as NonNullable<Analytics["clarity"]>;
    view().clarity = queue;
    queue("consentv2", { ad_Storage: "denied", analytics_Storage: "granted" });
    load(`https://www.clarity.ms/tag/${clarity}`);
  }
}

/** Guarda la decisión. Al retirarla se borran las cookies y se recarga para descargar los scripts. */
export function saveChoice(choice: "si" | "no") {
  memory = choice;
  try {
    window.localStorage.setItem(KEY, choice);
  } catch {
    // Vale mientras la página siga abierta.
  }
  if (choice === "no") {
    const domain = window.location.hostname.replace(/^www\./, "");
    for (const cookie of document.cookie.split("; ")) {
      const name = cookie.split("=")[0]!;
      if (!/^(_ga|_gid|_gat|_cl)/.test(name)) continue;
      for (const scope of ["", `; domain=.${domain}`])
        document.cookie = `${name}=; path=/; max-age=0${scope}`;
    }
    if (started) window.location.reload();
  }
  listeners.forEach((listener) => listener());
}

export type EventName =
  | "page_view"
  | "search"
  | "source_click"
  | "directions_click"
  | "map_open"
  | "report_submit"
  | "agenda_register"
  | "job_click"
  | "alert_open"
  | "video_play";

/** La dirección va sin búsqueda ni `#`: ahí pueden viajar palabras escritas por la persona. */
export function track(name: EventName, details: Record<string, string | number> = {}) {
  if (!started || typeof window === "undefined" || isPrivatePath(window.location.pathname)) return;
  const page = window.location.origin + window.location.pathname;
  const data = { ...details, page_location: page, page_referrer: "" };
  if (analyticsIds.gtm) view().dataLayer!.push({ event: name, ...data });
  else if (analyticsIds.ga) gtag("event", name, data);
  view().clarity?.("event", name);
}

/** Clics en enlaces, reconocidos por su destino: vale para las páginas de hoy y las que vengan. */
export function trackLink(link: HTMLAnchorElement) {
  const url = new URL(link.href, window.location.href);
  if (!url.protocol.startsWith("http")) return;
  if (url.host === window.location.host) {
    if (url.pathname.startsWith("/empleo/")) track("job_click", { item: url.pathname.slice(8) });
    return;
  }
  if (url.host === "www.google.com" && url.pathname.startsWith("/maps/dir"))
    track("directions_click");
  else if (/fuente|oficial|convocatoria/i.test(link.textContent + (link.ariaLabel ?? "")))
    track("source_click", { source: url.host });
  else if (window.location.pathname.startsWith("/empleo/"))
    track("job_click", { item: window.location.pathname.slice(8) });
}
