import { Link } from "@tanstack/react-router";

/** Eventos culturales (fichas editoriales), sus fechas en la Agenda y lo que envía el público. */
export function EventsTabs({ current }: { current: "groups" | "negritos" | "events" }) {
  return (
    <nav className="nc-panel-tabs" aria-label="Secciones de eventos">
      <Link
        to="/panel/cuadrillas"
        // Comparte dirección con la ruta: sin esto, las dos pestañas salen marcadas.
        activeOptions={{ exact: true, includeSearch: true }}
        aria-current={current === "groups" ? "page" : undefined}
      >
        Eventos culturales
      </Link>
      <Link
        to="/panel/cuadrillas"
        search={{ ruta: "negritos" }}
        aria-current={current === "negritos" ? "page" : undefined}
      >
        Ruta de los Negritos
      </Link>
      <Link to="/panel/eventos" aria-current={current === "events" ? "page" : undefined}>
        Fechas en la Agenda
      </Link>
      <Link to="/panel/comunidad" search={{ tema: "aviso-cuadrilla" }}>
        Enviados por el público
      </Link>
    </nav>
  );
}
