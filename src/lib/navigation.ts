// Menú de la web: qué secciones hay y qué novedades reales tiene cada una.
import { isAlert, isOpenAlert, isPowerIssue, isRoadIssue } from "@/lib/alerts";
import { filterByCategory, type CityItem } from "@/lib/city-content";
import { jobValidity, type Job } from "@/lib/jobs";
import { DAY } from "@/lib/lima-time";

export type NavItem = { key: string; label: string } & (
  { to: "/" | "/explorar" | "/mapa" | "/agenda" } | { slug: string }
);
export type NavGroup = { id: string; label: string; items: NavItem[] };

const category = (slug: string, label: string): NavItem => ({ key: slug, label, slug });

export const navGroups: NavGroup[] = [
  {
    id: "descubre",
    label: "Descubre",
    items: [
      { key: "inicio", label: "Inicio", to: "/" },
      { key: "explorar", label: "Explorar", to: "/explorar" },
      { key: "mapa", label: "Mapa", to: "/mapa" },
      { key: "agenda", label: "Agenda", to: "/agenda" },
    ],
  },
  {
    id: "informacion",
    label: "Información ciudadana",
    items: [
      category("noticias", "Noticias"),
      category("alertas", "Alertas"),
      category("transito", "Tránsito"),
      category("obras", "Obras"),
      category("seguridad", "Seguridad"),
    ],
  },
  {
    id: "servicios",
    label: "Servicios",
    items: [
      category("agua", "Agua"),
      category("electricidad", "Electricidad"),
      category("clima", "Clima"),
      category("salud", "Salud"),
      category("tramites", "Trámites"),
      category("educacion", "Educación"),
      category("empleos", "Empleos"),
    ],
  },
  {
    id: "cultura",
    label: "Cultura y ciudad",
    items: [
      category("eventos", "Eventos"),
      category("turismo", "Turismo"),
      category("comunidad", "Comunidad"),
      category("comercio", "Comercio"),
    ],
  },
];

/** Solo las secciones que existen en la base. */
export const visibleGroups = (slugs: string[]): NavGroup[] =>
  navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !("slug" in item) || slugs.includes(item.slug)),
    }))
    .filter(({ items }) => items.length > 0);

export const groupOf = (pathname: string) =>
  navGroups.find(({ items }) =>
    items.some((item) =>
      "slug" in item ? pathname === `/categoria/${item.slug}` : pathname === item.to,
    ),
  )?.id;

/** Una alerta resuelta, cancelada o vencida deja de ser un aviso. */
export const isCityAlert = (item: CityItem, now: number) =>
  isAlert(item) ? isOpenAlert(item, now) : item.category === "alertas";

export const countOf = (total: number, one: string, many: string) =>
  `${total} ${total === 1 ? one : many}`;

/** Lo que pasa ahora. La portada y el menú cuentan con la misma regla. */
export const cityPulse = (items: CityItem[], now: number) => ({
  transito: items.filter(isRoadIssue).length,
  electricidad: items.filter(isPowerIssue).length,
  alertas: items.filter((item) => isCityAlert(item, now)).length,
  agenda: items.filter((item) => item.type === "event" && item.agenda?.confirmation !== "cancelled")
    .length,
});
export type PulseKey = keyof ReturnType<typeof cityPulse>;

export const pulseText: Record<PulseKey, (total: number) => string> = {
  transito: (total) => countOf(total, "incidencia vigente", "incidencias vigentes"),
  electricidad: (total) => countOf(total, "aviso vigente", "avisos vigentes"),
  alertas: (total) => countOf(total, "aviso vigente", "avisos vigentes"),
  agenda: (total) => countOf(total, "actividad próxima", "actividades próximas"),
};

/** `text` es lo que lee un lector de pantalla: el número solo no dice de qué es. */
export type NavStatus = { text: string } & ({ count: number } | { tag: "live" | "new" });
export type NavStatuses = Partial<Record<string, NavStatus>>;
export const countedKeys = ["transito", "electricidad", "alertas", "agenda", "empleos"];

export const NEW_FOR = 3 * DAY;
export const LIVE_FOR = 30 * 60_000;

export function navStatuses({
  items,
  jobs,
  weather,
  seen,
  now,
}: {
  items: CityItem[] | undefined;
  jobs: Job[] | undefined;
  weather: { fetchedAt: number; fromCache: boolean } | undefined;
  /** Última visita a cada sección en este navegador. */
  seen: Record<string, number>;
  now: number;
}): NavStatuses {
  const result: NavStatuses = {};
  const count = (key: string, total: number, text: string) => {
    if (total > 0) result[key] = { count: total, text };
  };
  if (items) {
    const pulse = cityPulse(items, now);
    for (const key of Object.keys(pulse) as PulseKey[])
      count(key, pulse[key], pulseText[key](pulse[key]));
    for (const { items: links } of navGroups)
      for (const link of links) {
        if (!("slug" in link) || countedKeys.includes(link.slug) || link.slug === "clima") continue;
        const since = Math.max(now - NEW_FOR, seen[link.slug] ?? 0);
        const fresh = filterByCategory(items, link.slug).some((item) => {
          const moment = Date.parse(item.date);
          return item.type !== "event" && moment > since && moment <= now;
        });
        if (fresh) result[link.slug] = { tag: "new", text: "publicaciones nuevas" };
      }
  }
  if (jobs) {
    const open = jobs.filter((job) => jobValidity(job, now) !== "expired").length;
    count("empleos", open, countOf(open, "convocatoria abierta", "convocatorias abiertas"));
  }
  // «En vivo» solo si el servicio respondió hace poco. Una copia guardada no lo es.
  if (weather && !weather.fromCache && now - weather.fetchedAt < LIVE_FOR)
    result["clima"] = { tag: "live", text: "datos que se actualizan solos" };
  return result;
}
