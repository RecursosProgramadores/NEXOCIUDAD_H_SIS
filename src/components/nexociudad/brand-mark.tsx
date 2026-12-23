const RING =
  "M44.5 96.2C30 93 20 86 13.5 77M9 62C8 48 13 37 20.3 30.5 32 18 47 12 65.5 12 91 12 111 29 112 53.3 112 70 104 82 93 92";
const LINKS = "M11.6 72Q23 65.5 33 62.5M97 56 112 53.3";
const PIN =
  "M43 85C36 74 31.7 65 31.7 55.4a33.15 33.15 0 0 1 66.3 0c0 5.6-1.3 10-3 14.9C75 68.5 58 73.5 43 85ZM45.1 67.9C43 64 41.9 60 41.9 56.5a23.2 23.2 0 0 1 46.4 0c0 4-1.2 7.6-2.9 11.1h-.8V58.2l-4.5-.2v5.2h-2.6V53.2L75 51.7l-2.5 1.5V57c-2.5 0-4.300.9-6 2.3V49h-.8v-3.5l-1.7-4-1.7 4V49h-.7v12h-2.8v-4.2l-4.2-3-4.3 3v10.5h-1.2v-6.5h-4ZM53.4 67.5v-2.2a1.2 1.2 0 0 1 2.4 0v2.2ZM62.9 67.5v-2.2a1.2 1.2 0 0 1 2.4 0v2.2Z";
const ROAD =
  "M45 88.3C57 77 70 72.8 83.8 71.9 70 75 58 82 48.3 92.5ZM52.7 98C63 83 78 73.5 94 72 88 84 77 97 66.5 109.2q-1.5 1.5-3 0Z";

/**
 * Isotipo del manual de marca: la ciudad dentro de un pin, rodeada por nodos conectados.
 * Pin, camino y anillo toman el color del texto, así que sirve sobre claro y sobre azul noche.
 * `mono` pinta también los nodos con ese color.
 */
export function NexoMark({ className = "", mono = false }: { className?: string; mono?: boolean }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="3 2 118 110" fill="currentColor">
      <path d={RING} fill="none" stroke="currentColor" strokeWidth="2.8" />
      <path d={LINKS} fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d={PIN} fillRule="evenodd" />
      <path d={ROAD} />
      <g fill={mono ? undefined : "var(--nc-turquoise)"}>
        <circle cx="20.3" cy="30.5" r="6.5" />
        <circle cx="11.6" cy="72.2" r="6.5" />
        <circle cx="112" cy="53.3" r="6.4" />
        <circle cx="91.2" cy="93.8" r="6.2" />
      </g>
      <circle cx="65.5" cy="11.5" r="7.1" fill={mono ? undefined : "var(--nc-amber)"} />
    </svg>
  );
}

/** Nombre en dos colores y lema, como en el manual. */
export function BrandName() {
  return (
    <span className="nc-brand-words">
      <strong>
        Nexo<span>Ciudad</span>
      </strong>
      <small>
        Informa <i>·</i> Conecta <i>·</i> Participa
      </small>
    </span>
  );
}
