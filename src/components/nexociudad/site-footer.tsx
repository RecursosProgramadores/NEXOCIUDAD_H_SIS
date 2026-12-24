// Pie de página: teléfonos de emergencia, índice del sitio y cómo trabaja NexoCiudad.
import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowRight, ArrowUp, Phone, ShieldCheck } from "lucide-react";

import { measures } from "@/lib/analytics";
import { contactChannels } from "@/lib/contact";
import { emergencyNumbers } from "@/lib/security";
import { BrandName, NexoMark, useCatalogs } from "./shared";

type FooterLink = { label: string; slug: string } | ({ label: string } & LinkProps);

const groups: { title: string; links: FooterLink[] }[] = [
  {
    title: "Infórmate",
    links: [
      { label: "Noticias", slug: "noticias" },
      { label: "Alertas", slug: "alertas" },
      { label: "Tránsito", slug: "transito" },
      { label: "Obras públicas", slug: "obras" },
      { label: "Clima", slug: "clima" },
    ],
  },
  {
    title: "Resuelve",
    links: [
      { label: "Trámites", slug: "tramites" },
      { label: "Salud", slug: "salud" },
      { label: "Educación", slug: "educacion" },
      { label: "Agua", slug: "agua" },
      { label: "Electricidad", slug: "electricidad" },
      { label: "Directorio de servicios", to: "/servicios" },
    ],
  },
  {
    title: "Vive Huánuco",
    links: [
      { label: "Agenda", to: "/agenda" },
      { label: "Turismo", slug: "turismo" },
      { label: "Ruta de los Negritos", to: "/ruta-negritos" },
      { label: "Negocios", slug: "comercio" },
      { label: "Empleos", slug: "empleos" },
    ],
  },
  {
    title: "Participa",
    links: [
      { label: "Enviar un reporte", to: "/reportar" },
      { label: "Corregir un dato", to: "/reportar", search: { tipo: "correccion" } },
      { label: "Registrar una actividad", to: "/agenda/registrar" },
      { label: "Registrar un negocio", to: "/comercio/registrar" },
      { label: "Todos los temas", to: "/explorar" },
    ],
  },
];

const urgent = emergencyNumbers.filter(({ number }) =>
  ["105", "116", "106", "100"].includes(number),
);

export function SiteFooter() {
  const { getCategory } = useCatalogs();
  const { email, whatsapp } = contactChannels();
  return (
    <>
      <Skyline />
      <footer className="nc-footer">
        <section className="nc-footer-urgent" aria-labelledby="pie-emergencias">
          <div>
            <h2 id="pie-emergencias">En una emergencia, llama</h2>
            <Link to="/categoria/$slug" params={{ slug: "seguridad" }}>
              Ver todos los números
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>
          <ul>
            {urgent.map(({ number, name, use }) => (
              <li key={number}>
                <a href={`tel:${number}`}>
                  <Phone aria-hidden="true" />
                  <strong>{number}</strong>
                  <span>
                    {name}
                    <small>{use}</small>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <div className="nc-footer-main">
          <div className="nc-footer-about">
            <Link to="/" className="nc-footer-brand" aria-label="NexoCiudad, ir al inicio">
              <span className="nc-brand-mark">
                <NexoMark />
              </span>
              <BrandName />
            </Link>
            <p>Una Huánuco más informada, más conectada.</p>
          </div>
          <nav className="nc-footer-index" aria-label="Pie de página">
            {groups.map(({ title, links }) => (
              <div key={title}>
                <h2>{title}</h2>
                <ul>
                  {links
                    .filter((link) => !("slug" in link) || getCategory(link.slug))
                    .map(({ label, ...link }) => (
                      <li key={label}>
                        {"slug" in link ? (
                          <Link to="/categoria/$slug" params={{ slug: link.slug }}>
                            {label}
                          </Link>
                        ) : (
                          <Link {...link}>{label}</Link>
                        )}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <p className="nc-footer-trust">
          <ShieldCheck aria-hidden="true" />
          <span>
            Cada publicación muestra su fuente y su verificación. NexoCiudad informa: no reemplaza a
            las entidades oficiales.{" "}
            <Link to="/privacidad" hash="fuentes">
              Cómo verificamos
            </Link>
          </span>
        </p>

        <div className="nc-footer-base">
          <p>© {new Date().getFullYear()} NexoCiudad · Huánuco, Perú</p>
          <ul>
            <li>
              <Link to="/contacto">Contacto</Link>
            </li>
            <li>
              <Link to="/privacidad">Privacidad</Link>
            </li>
            <li>
              <Link to="/privacidad" hash="fuentes">
                Fuentes
              </Link>
            </li>
            {whatsapp && (
              <li>
                <a href={whatsapp} target="_blank" rel="noopener noreferrer">
                  WhatsApp<span className="sr-only"> (en otra pestaña)</span>
                </a>
              </li>
            )}
            {email && (
              <li>
                <a href={`mailto:${email}`}>{email}</a>
              </li>
            )}
            {measures() && (
              <li>
                <Link to="/privacidad" hash="medicion">
                  Medición de visitas
                </Link>
              </li>
            )}
            <li>
              <button
                type="button"
                onClick={() => {
                  window.scrollTo({ top: 0 });
                  document.getElementById("contenido")?.focus({ preventScroll: true });
                }}
              >
                Volver arriba
                <ArrowUp aria-hidden="true" />
              </button>
            </li>
          </ul>
        </div>
      </footer>
    </>
  );
}

/** Montañas y torres de Huánuco, como en el manual de marca. Da paso al pie de página. */
function Skyline() {
  return (
    <svg
      className="nc-skyline"
      viewBox="0 0 1200 92"
      preserveAspectRatio="xMaxYMax slice"
      fill="currentColor"
      aria-hidden="true"
    >
      <path opacity=".1" d="M0 92V74l150-30 90 22L420 22l120 40 130-44 150 48L1000 6l200 58v28Z" />
      <path opacity=".18" d="M0 92V84l210-26 160 22 190-34 170 34 190-46 280 44v14Z" />
      <path d="M0 92v-8h760v-8h22v-6h20v10h26V64l12-8 12 8v14h34V60l18-14 18 14v16h12V40h4V30l7-18 7 18v10h4v32c14-8 28-8 40 0V52l14-9 14 9v24h22V60h24v18h40v-8h26v10h84v12Z" />
    </svg>
  );
}
