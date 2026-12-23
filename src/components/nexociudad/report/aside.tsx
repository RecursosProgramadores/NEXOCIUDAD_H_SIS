// Qué pasa después de enviar.
import { Link } from "@tanstack/react-router";
import { ArrowRight, Sparkles, TriangleAlert } from "lucide-react";

export function ReportAside() {
  return (
    <aside className="nc-report-aside">
      <div className="nc-report-aside-top">
        <span>
          <Sparkles />
        </span>
        <p className="nc-eyebrow">PARTICIPA</p>
        <h3>Una ciudad mejor empieza por escuchar.</h3>
        <ol className="nc-after-send">
          <li>Lo recibe el equipo, en privado.</li>
          <li>Una persona lo comprueba. Puede pedirte más información.</li>
          <li>Si se aprueba, publicamos un resumen sin tus datos.</li>
          <li>Con tu enlace de seguimiento ves cada paso.</li>
        </ol>
      </div>
      <div className="nc-report-aside-note">
        <TriangleAlert />
        <p>NexoCiudad no atiende emergencias. Ante un peligro inmediato, llama al 105 o al 116.</p>
      </div>
      <Link to="/categoria/$slug" params={{ slug: "comunidad" }} className="nc-text-link">
        Ver lo que ya se publicó
        <ArrowRight />
      </Link>
    </aside>
  );
}
