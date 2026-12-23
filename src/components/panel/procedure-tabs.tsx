import { Link } from "@tanstack/react-router";

/** Todo lo de Trámites: dos módulos propios y los avisos que llegan de la web. */
export function ProcedureTabs({ current }: { current: "procedures" | "institutions" }) {
  const mark = (tab: typeof current) => (tab === current ? "page" : undefined);
  return (
    <nav className="nc-panel-tabs" aria-label="Secciones de Trámites">
      <Link to="/panel/tramites" activeOptions={{ exact: true }} aria-current={mark("procedures")}>
        Trámites
      </Link>
      <Link to="/panel/tramites/instituciones" aria-current={mark("institutions")}>
        Instituciones
      </Link>
      <Link to="/panel/comunidad" search={{ clase: "correction" }}>
        Errores avisados
      </Link>
      <Link to="/panel/fuentes">Fuentes</Link>
    </nav>
  );
}
