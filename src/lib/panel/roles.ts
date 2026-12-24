import {
  BadgeCheck,
  ChartColumn,
  Crown,
  PenLine,
  Radar,
  Scale,
  type LucideIcon,
} from "lucide-react";

import { roleNames, type Role } from "./permissions";

/** Qué hace cada rol, en una línea. Los módulos salen de `panelModules`, no de aquí. */
export const roleAbout: Record<Role, { icon: LucideIcon; does: string }> = {
  admin: { icon: Crown, does: "Abre todo y gestiona cuentas, roles y configuración." },
  moderator: { icon: Scale, does: "Atiende reportes, mensajes y cierres de calles." },
  editor: { icon: PenLine, does: "Escribe contenido y lo envía a revisión. No publica." },
  verifier: { icon: BadgeCheck, does: "Comprueba, aprueba y publica el contenido." },
  source_operator: { icon: Radar, does: "Propone fuentes y registra capturas." },
  analyst: { icon: ChartColumn, does: "Consulta contenido y totales. No cambia nada." },
};

export const roleList = Object.keys(roleNames) as Role[];

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("") || "?";
