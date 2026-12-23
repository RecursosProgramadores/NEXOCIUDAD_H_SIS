import { Link } from "@tanstack/react-router";

import { canOpen } from "@/lib/panel/permissions";

import { useAccess } from "./access";

type Tab = "opportunities" | "schools";

export function EducationTabs({ current }: { current: Tab }) {
  const { roles } = useAccess();
  const mark = (tab: Tab) => (tab === current ? "page" : undefined);
  return (
    <nav className="nc-panel-tabs" aria-label="Secciones de Educación">
      <Link
        to="/panel/educacion"
        activeOptions={{ exact: true }}
        aria-current={mark("opportunities")}
      >
        Oportunidades
      </Link>
      <Link to="/panel/educacion/instituciones" aria-current={mark("schools")}>
        Instituciones
      </Link>
      {canOpen(roles, "sources") && <Link to="/panel/fuentes">Fuentes</Link>}
    </nav>
  );
}
