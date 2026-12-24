import { Link } from "@tanstack/react-router";

import { canOpen } from "@/lib/panel/permissions";

import { useAccess } from "./access";

type Tab = "incidents" | "transport" | "terminals";

/** Todo lo de Tránsito: tres módulos propios y los reportes que llegan de la web. */
export function TrafficTabs({ current }: { current: Tab }) {
  const { roles } = useAccess();
  const mark = (tab: Tab) => (tab === current ? "page" : undefined);
  return (
    <nav className="nc-panel-tabs" aria-label="Secciones de Tránsito">
      <Link to="/panel/transito" activeOptions={{ exact: true }} aria-current={mark("incidents")}>
        Incidencias
      </Link>
      <Link to="/panel/transito/transporte" aria-current={mark("transport")}>
        Transporte
      </Link>
      <Link to="/panel/transito/terminales" aria-current={mark("terminals")}>
        Terminales
      </Link>
      {canOpen(roles, "closures") && <Link to="/panel/cierres">Reportes y cierres</Link>}
    </nav>
  );
}
