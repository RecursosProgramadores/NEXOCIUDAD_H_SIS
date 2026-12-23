import { Link } from "@tanstack/react-router";

type Tab = "campaigns" | "facilities" | "advice" | "contacts";

/** Todo lo de Salud: dos módulos propios y lo que comparte con Publicaciones y Servicios. */
export function HealthTabs({ current }: { current: Tab }) {
  const mark = (tab: Tab) => (tab === current ? "page" : undefined);
  return (
    <nav className="nc-panel-tabs" aria-label="Secciones de Salud">
      <Link to="/panel/salud/campanas" aria-current={mark("campaigns")}>
        Campañas
      </Link>
      <Link to="/panel/salud/centros" aria-current={mark("facilities")}>
        Establecimientos
      </Link>
      <Link
        to="/panel/salud"
        activeOptions={{ exact: true, includeSearch: true }}
        aria-current={mark("advice")}
      >
        Comunicados y orientación
      </Link>
      <Link to="/panel/salud" search={{ vista: "contactos" }} aria-current={mark("contacts")}>
        Contactos
      </Link>
      <Link to="/panel/comunidad" search={{ clase: "correction" }}>
        Errores avisados
      </Link>
      <Link to="/panel/fuentes">Fuentes</Link>
    </nav>
  );
}
