// Qué enseña la interfaz a cada rol. No es la seguridad: la base vuelve a comprobarlo con RLS.
export const roleNames = {
  admin: "Administrador",
  moderator: "Moderador",
  editor: "Editor",
  verifier: "Verificador",
  source_operator: "Operador de fuentes",
  analyst: "Analista",
} as const;

export type Role = keyof typeof roleNames;

export const panelModules = {
  dashboard: ["admin", "moderator", "editor", "verifier", "source_operator", "analyst"],
  /** Edición solo recibe de la base ideas y avisos. Análisis solo ve los totales. */
  community: ["admin", "moderator", "editor", "verifier", "analyst"],
  reports: ["admin", "moderator", "editor", "verifier"],
  security: ["admin", "moderator", "verifier"],
  contacts: ["admin", "moderator"],
  /** Mensajes de la página de contacto. */
  messages: ["admin", "moderator"],
  photos: ["admin", "moderator", "verifier"],
  closures: ["admin", "moderator"],
  history: ["admin", "moderator"],
  publications: ["admin", "editor", "verifier", "analyst"],
  events: ["admin", "editor", "verifier", "analyst"],
  groups: ["admin", "editor", "verifier", "analyst"],
  services: ["admin", "editor", "verifier", "analyst"],
  places: ["admin", "editor", "verifier", "analyst"],
  tourism: ["admin", "editor", "verifier", "analyst"],
  health: ["admin", "editor", "verifier", "analyst"],
  procedures: ["admin", "editor", "verifier", "analyst"],
  education: ["admin", "editor", "verifier", "analyst"],
  traffic: ["admin", "editor", "verifier", "analyst"],
  power: ["admin", "editor", "verifier", "analyst"],
  works: ["admin", "editor", "verifier", "analyst"],
  alerts: ["admin", "editor", "verifier", "analyst"],
  commerce: ["admin", "editor", "verifier", "analyst"],
  jobs: ["admin", "editor", "verifier", "analyst"],
  sources: ["admin", "source_operator", "verifier", "editor", "analyst"],
  source_review: ["admin", "source_operator", "verifier", "editor", "analyst"],
  /** Registro técnico. La base solo se lo entrega a administración. */
  audit: ["admin"],
  users: ["admin"],
  settings: ["admin"],
} as const satisfies Record<string, readonly Role[]>;

export type PanelModule = keyof typeof panelModules;

export function isRole(code: string): code is Role {
  return code in roleNames;
}

export function hasRole(roles: readonly Role[], ...allowed: readonly Role[]): boolean {
  return roles.some((role) => allowed.includes(role));
}

export function canOpen(roles: readonly Role[], module: PanelModule): boolean {
  return hasRole(roles, ...panelModules[module]);
}

export type EditorialStatus =
  | "draft"
  | "in_review"
  | "approved"
  | "published"
  | "needs_update"
  | "cancelled"
  | "finished"
  | "archived";

const transitions: Record<EditorialStatus, readonly EditorialStatus[]> = {
  draft: ["in_review", "archived"],
  in_review: ["approved", "draft", "archived"],
  approved: ["published", "draft", "archived"],
  published: ["needs_update", "cancelled", "finished", "archived"],
  needs_update: ["published", "draft", "archived"],
  cancelled: ["archived", "draft"],
  finished: ["archived"],
  archived: ["draft"],
};

/** Cambios de estado que esta persona puede hacer. Repite las reglas del circuito editorial. */
export function allowedTransitions(
  roles: readonly Role[],
  status: EditorialStatus,
  isAuthor: boolean,
  /** Solo los eventos se cancelan. Ellos y las promociones se dan por finalizados. */
  agenda = false,
  /** Publicaciones, campañas, centros de salud, instituciones, trámites y comercios quedan «en actualización». */
  news = false,
): EditorialStatus[] {
  const verifies = hasRole(roles, "admin", "verifier");
  const edits = verifies || hasRole(roles, "editor");
  return transitions[status].filter((next) => {
    if (!agenda && (next === "cancelled" || next === "finished")) return false;
    if (!news && next === "needs_update") return false;
    if (next === "approved" && isAuthor && !roles.includes("admin")) return false;
    const openStates = ["draft", "in_review"];
    return openStates.includes(status) && openStates.includes(next) ? edits : verifies;
  });
}

export function canEditContent(roles: readonly Role[], status: EditorialStatus): boolean {
  if (status === "draft" || status === "in_review") {
    return hasRole(roles, "admin", "editor", "verifier");
  }
  return (
    (status === "published" || status === "needs_update") && hasRole(roles, "admin", "verifier")
  );
}
