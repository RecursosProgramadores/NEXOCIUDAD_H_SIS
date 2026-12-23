// Menú del panel. Solo decide qué se enseña: cada página vuelve a comprobar el permiso y la base,
// con RLS, tiene la última palabra.
import {
  BookOpenText,
  BriefcaseBusiness,
  CalendarDays,
  Construction,
  Drum,
  Gauge,
  GraduationCap,
  HeartPulse,
  History,
  Inbox,
  Landmark,
  LayoutGrid,
  Mail,
  MapPin,
  MessagesSquare,
  Mountain,
  Newspaper,
  Route,
  ScrollText,
  Settings,
  ShieldCheck,
  Siren,
  Store,
  TrafficCone,
  UsersRound,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { canOpen, type PanelModule, type Role } from "./permissions";

export const environment = import.meta.env.DEV ? "Local" : "Producción";

export type NavEntry = {
  id: PanelModule;
  to: string;
  search?: Record<string, string>;
  label: string;
  icon: LucideIcon;
  /** Otras palabras con las que alguien puede buscarlo. */
  words?: string;
};
export type NavGroup = { id: string; label: string; items: readonly NavEntry[] };

export const panelGroups: readonly NavGroup[] = [
  {
    id: "operacion",
    label: "Operación",
    items: [
      { id: "dashboard", to: "/panel", label: "Resumen", icon: Gauge, words: "inicio totales" },
      {
        id: "community",
        to: "/panel/comunidad",
        label: "Comunidad",
        icon: MessagesSquare,
        words: "reportes ideas avisos correcciones",
      },
      {
        id: "messages",
        to: "/panel/mensajes",
        label: "Mensajes",
        icon: Mail,
        words: "contacto correo",
      },
      { id: "security", to: "/panel/seguridad", label: "Seguridad", icon: ShieldCheck },
      {
        id: "closures",
        to: "/panel/cierres",
        label: "Cierres de calles",
        icon: TrafficCone,
        words: "vías bloqueos",
      },
      {
        id: "history",
        to: "/panel/auditoria",
        label: "Historial",
        icon: History,
        words: "decisiones",
      },
    ],
  },
  {
    id: "contenido",
    label: "Contenido",
    items: [
      {
        id: "publications",
        to: "/panel/publicaciones",
        label: "Publicaciones",
        icon: Newspaper,
        words: "noticias artículos",
      },
      {
        id: "events",
        to: "/panel/eventos",
        label: "Eventos",
        icon: CalendarDays,
        words: "agenda actividades",
      },
      {
        id: "groups",
        to: "/panel/cuadrillas",
        label: "Eventos culturales",
        icon: Drum,
        words: "cuadrillas negritos danzas",
      },
      { id: "services", to: "/panel/servicios", label: "Servicios", icon: LayoutGrid },
      { id: "places", to: "/panel/lugares", label: "Lugares", icon: MapPin },
      { id: "tourism", to: "/panel/turismo", label: "Turismo", icon: Mountain },
      {
        id: "health",
        to: "/panel/salud",
        label: "Salud",
        icon: HeartPulse,
        words: "campañas hospitales centros",
      },
      {
        id: "education",
        to: "/panel/educacion",
        label: "Educación",
        icon: GraduationCap,
        words: "becas universidades colegios",
      },
      {
        id: "procedures",
        to: "/panel/tramites",
        label: "Trámites",
        icon: Landmark,
        words: "instituciones",
      },
      {
        id: "jobs",
        to: "/panel/empleos",
        label: "Empleos",
        icon: BriefcaseBusiness,
        words: "trabajo convocatorias",
      },
      {
        id: "commerce",
        to: "/panel/comercio",
        label: "Comercio",
        icon: Store,
        words: "negocios promociones",
      },
    ],
  },
  {
    id: "ciudad",
    label: "Ciudad",
    items: [
      { id: "alerts", to: "/panel/alertas", label: "Alertas", icon: Siren, words: "emergencias" },
      {
        id: "traffic",
        to: "/panel/transito",
        label: "Tránsito",
        icon: Route,
        words: "transporte terminales incidencias",
      },
      {
        id: "power",
        to: "/panel/electricidad",
        label: "Electricidad",
        icon: Zap,
        words: "luz cortes",
      },
      { id: "works", to: "/panel/obras", label: "Obras", icon: Construction },
    ],
  },
  {
    id: "sistema",
    label: "Sistema",
    items: [
      { id: "sources", to: "/panel/fuentes", label: "Fuentes", icon: BookOpenText },
      {
        id: "source_review",
        to: "/panel/revision",
        label: "Fuentes por revisar",
        icon: Inbox,
        words: "capturas propuestas",
      },
      {
        id: "audit",
        to: "/panel/auditoria",
        search: { vista: "registro" },
        label: "Auditoría",
        icon: ScrollText,
        words: "registro técnico cambios",
      },
      {
        id: "users",
        to: "/panel/usuarios",
        label: "Usuarios y roles",
        icon: UsersRound,
        words: "equipo cuentas permisos",
      },
      {
        id: "settings",
        to: "/panel/configuracion",
        label: "Configuración",
        icon: Settings,
        words: "categorías prioridad",
      },
    ],
  },
];

const allEntries = panelGroups.flatMap((group) => group.items);

/** Los grupos con lo que esta persona puede abrir. Un grupo vacío no aparece. */
export function navFor(roles: readonly Role[]): NavGroup[] {
  return panelGroups
    .map((group) => ({ ...group, items: group.items.filter(({ id }) => canOpen(roles, id)) }))
    .filter((group) => group.items.length > 0);
}

/** Módulo de una dirección, también en sus fichas y secciones. */
export function entryAt(pathname: string, search: Record<string, unknown>): NavEntry | undefined {
  const path = pathname.replace(/\/+$/, "");
  const matches = allEntries.filter(({ to }) =>
    to === "/panel" ? path === to : path === to || path.startsWith(`${to}/`),
  );
  // Historial y Auditoría comparten dirección: las distingue la vista.
  return (
    matches.find((entry) => entry.search && entry.search["vista"] === search["vista"]) ??
    matches.find((entry) => !entry.search)
  );
}

export const groupOfEntry = (id: PanelModule) =>
  panelGroups.find((group) => group.items.some((item) => item.id === id));

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

/** Busca por nombre o por palabra relacionada, sin distinguir tildes. Primero, lo que empieza así. */
export function findEntries(groups: readonly NavGroup[], text: string): NavEntry[] {
  const query = plain(text);
  const items = groups.flatMap((group) => group.items);
  if (!query) return items;
  const rank = ({ label, words = "" }: NavEntry) => {
    const name = plain(label);
    if (name.startsWith(query)) return 0;
    if (name.split(" ").some((word) => word.startsWith(query))) return 1;
    if (
      plain(words)
        .split(" ")
        .some((word) => word.startsWith(query))
    )
      return 2;
    return name.includes(query) ? 3 : -1;
  };
  return items
    .map((entry) => ({ entry, rank: rank(entry) }))
    .filter((result) => result.rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .map(({ entry }) => entry);
}
