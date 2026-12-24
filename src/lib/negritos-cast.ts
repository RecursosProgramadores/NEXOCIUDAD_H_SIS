import { fromLima } from "@/lib/lima-time";

/**
 * Contenido de temporada: las fotos están en `public/temporada/negritos-2026-2027/`.
 * La sección se retira sola al terminar el 20 de enero de 2027 (hora de Perú).
 */
export const NEGRITOS_CAST_UNTIL = fromLima("2027-01-21").getTime();
export const CAST_LICENSE_URL = "https://creativecommons.org/licenses/by-sa/4.0/deed.es";

type CastMember = {
  name: string;
  /** Texto propio, a partir de la Resolución Viceministerial 000166-2021-VMPCIC/MC. */
  role: string;
  image: string;
  alt: string;
  author: string;
  /** Página de la foto original en Wikimedia Commons. */
  source: string;
  /** La foto muestra a un danzante, pero su autor no confirma el cargo. */
  reference?: boolean;
};

const folder = "/temporada/negritos-2026-2027";

export const negritosCast: CastMember[] = [
  {
    name: "Turco y dama",
    role: "La pareja que encabeza la cuadrilla, a modo de soberanos.",
    image: `${folder}/turco-y-dama.webp`,
    alt: "La dama, con vestido azul de falda amplia, junto al turco, con sombrero y casaca de bordes dorados",
    author: "Pitxiquin",
    source:
      "https://commons.wikimedia.org/wiki/File:Danza_de_los_Negritos_davant_la_Municipalidad_de_Hu%C3%A1nuco01.jpg",
  },
  {
    name: "Corochanos",
    role: "Acompañan a la pareja principal con sombrero de copa, barba larga y matraca. Su nombre se atribuye a un español del siglo XVII.",
    image: `${folder}/corochano.webp`,
    alt: "Un corochano con sombrero de copa celeste, máscara de nariz roja, barba larga y matraca",
    author: "Pitxiquin",
    source:
      "https://commons.wikimedia.org/wiki/File:Negritos_de_Hu%C3%A1nuco_al_jir%C3%B3n_2_de_Mayo02.jpg",
  },
  {
    name: "Abanderados",
    role: "Dos danzantes con capa y máscara de barba negra que llevan los estandartes.",
    image: `${folder}/abanderados.webp`,
    alt: "Dos abanderados con traje azul, capa roja y estandartes con cintas",
    author: "Pitxiquin",
    source:
      "https://commons.wikimedia.org/wiki/File:Balladors_del_Baile_de_los_Negritos_de_Hu%C3%A1nuco_2017_a_la_Plaza_de_Armas.jpg",
  },
  {
    name: "Caporales",
    role: "Dan las órdenes de cada mudanza o cambio de paso.",
    image: `${folder}/caporal.webp`,
    alt: "Un danzante con traje bordado baila delante de su cuadrilla",
    author: "Scottzehnder",
    source: "https://commons.wikimedia.org/wiki/File:Negritos_de_huanuco.jpg",
    reference: true,
  },
  {
    name: "Guiadores",
    role: "Transmiten esas órdenes y a veces reemplazan a los caporales.",
    image: `${folder}/guiador.webp`,
    alt: "Un danzante con máscara y traje dorado, con sus compañeros detrás",
    author: "Pitxiquin",
    source:
      "https://commons.wikimedia.org/wiki/File:Danza_de_los_Negritos_davant_la_Municipalidad_de_Hu%C3%A1nuco03.jpg",
    reference: true,
  },
  {
    name: "Pampas",
    role: "El cuerpo de baile, casi siempre en doce parejas.",
    image: `${folder}/pampas.webp`,
    alt: "Danzantes de traje morado y penacho de plumas bailan en la calle",
    author: "Rups Ald",
    source: "https://commons.wikimedia.org/wiki/File:Negritos_de_Hu%C3%A1nuco_2.jpg",
  },
];
