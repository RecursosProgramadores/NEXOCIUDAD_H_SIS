// Fotos de Electricidad, en `public/electricidad`. Las de la región son de Wikimedia Commons y
// muestran la zona, no la oficina; las de Unsplash son de referencia. La página dice cuál es cuál.
import type { CityItem, TourismPhoto } from "@/lib/city-content";
import { isIncident, isPower } from "@/lib/power";

const licenses = {
  "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/deed.es",
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/deed.es",
  CC0: "https://creativecommons.org/publicdomain/zero/1.0/deed.es",
} as const;

/** Foto tomada en la región: `place` dice dónde. */
const local = (
  file: string,
  place: string,
  author: string,
  license: keyof typeof licenses,
  commons: string,
): TourismPhoto => ({
  url: `/electricidad/${file}.webp`,
  alt: place,
  place,
  author,
  license,
  licenseUrl: licenses[license],
  sourceUrl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(commons)}`,
});

const reference = (file: string, alt: string, author: string, id: string): TourismPhoto => ({
  url: `/electricidad/${file}.webp`,
  alt,
  author,
  license: "Unsplash (foto de referencia)",
  licenseUrl: "https://unsplash.com/es/licencia",
  sourceUrl: `https://unsplash.com/es/fotos/${id}`,
});

export const powerPhotos = {
  // La usa el tablero de la página como fondo, desde styles.css.
  noche: local(
    "huanuco-noche",
    "Huánuco de noche",
    "Ricardo Leon",
    "CC BY-SA 3.0",
    "Huanuco_At_Night_(22764063).jpeg",
  ),
  calle: local(
    "calle-huanuco",
    "Calle de Huánuco",
    "Ceciliogratelli",
    "CC BY-SA 3.0",
    "Street_in_Huánuco,_Peru.jpg",
  ),
  plaza: local(
    "plaza-huanuco",
    "Plaza de Armas de Huánuco",
    "AgainErick",
    "CC BY-SA 3.0",
    "Huánuco_Plaza_Fountain_by_Night.jpg",
  ),
  sanSebastian: local(
    "san-sebastian",
    "Parque San Sebastián, Huánuco",
    "Pitxiquin",
    "CC BY-SA 4.0",
    "Parque_de_San_Sebastián_amb_l'església_al_fons_de_nit_el_gener_de_2017_a_Huánuco.jpg",
  ),
  amarilis: local(
    "puente-amarilis",
    "Puente de Amarilis",
    "Karen Arévalo Calle",
    "CC0",
    "Puente_amarilis_huanuco_2023.jpg",
  ),
  alameda: local(
    "alameda-peru",
    "Av. Alameda Perú, Tingo María",
    "Pitxiquin",
    "CC BY-SA 4.0",
    "Avenida_Alameda_Peru_de_Tingo_María_de_nit.jpg",
  ),
  titoJaime: local(
    "tito-jaime",
    "Av. Tito Jaime, Tingo María",
    "Pitxiquin",
    "CC BY-SA 4.0",
    "Encreuament_entre_l'Avenida_Tito_Jaime_i_el_carrer_Cayumba_a_Tingo_María.jpg",
  ),
  lluvia: reference("lluvia", "Farola encendida bajo la lluvia", "Levi Trimmer", "ujjLihAX5EI"),
  tablero: reference("tablero", "Tablero eléctrico con sus llaves", "Mark Kats", "oj1zW_PNI4k"),
  planos: reference("planos", "Planos de una vivienda", "Jonathan Borba", "rn00OVh0gEI"),
  pago: reference("pago", "Pago con tarjeta en un lector", "SumUp", "XBi0c3PBR14"),
  revision: reference(
    "revision",
    "Manos con guantes que revisan un tablero eléctrico",
    "Toolmash Expo",
    "PkHf7BUWbtk",
  ),
  medidores: reference("medidores", "Medidores de luz", "Jon Moore", "g4PJkWiAmVo"),
  postes: reference(
    "postes-rurales",
    "Postes de luz en una zona rural",
    "Daniele Turani",
    "7jKr9fqqBbo",
  ),
} satisfies Record<string, TourismPhoto>;
export type PowerPhotoId = keyof typeof powerPhotos;

const byRef: Record<string, PowerPhotoId> = {
  "luz-y-lluvias-electrocentro": "lluvia",
  "prevenir-accidentes-electricos-osinergmin": "tablero",
  "reportar-falla-electrica-osinergmin": "calle",
  "electrificacion-san-juan-marambuco": "postes",
  "pagar-recibo-luz-electrocentro": "pago",
  "certificado-factibilidad-electrica": "planos",
  "corte-temporal-definitivo-luz": "revision",
  "solicitar-medidor-luz-electrocentro": "medidores",
  "electrocentro-huanuco": "plaza",
  "electrocentro-amarilis": "amarilis",
  "electrocentro-tingo-maria": "alameda",
  "osinergmin-huanuco": "sanSebastian",
  "osinergmin-tingo-maria": "titoJaime",
};
/** Para lo que se publique después, según su tema. */
const byType: Record<string, PowerPhotoId> = {
  seguridad: "tablero",
  reclamos: "calle",
  electrificacion: "postes",
};

/** Un corte o un riesgo nunca lleva una foto que no sea la suya: parecería el lugar del hecho. */
export function powerPhoto(item: CityItem): TourismPhoto | undefined {
  if (isPower(item) && isIncident(item)) return undefined;
  const id = byRef[item.ref] ?? byType[item.power?.type ?? ""];
  return id && powerPhotos[id];
}

const all: TourismPhoto[] = Object.values(powerPhotos);
export const localPowerPhotos = all.filter(({ place }) => place);
export const referenceAuthors = new Intl.ListFormat("es").format(
  all.filter(({ place }) => !place).map(({ author }) => author),
);
