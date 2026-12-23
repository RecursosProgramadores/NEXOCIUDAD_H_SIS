// Fotos de referencia de Salud. Son de Unsplash (uso gratuito, también comercial) y están en
// `public/salud`. No muestran a pacientes ni lugares de Huánuco, y la página lo dice.
type HealthPhoto = { src: string; author: string };

const photo = (file: string, author: string): HealthPhoto => ({
  src: `/salud/${file}.webp`,
  author,
});

export const healthPhotos = {
  "campana-vacunacion": photo("campana-vacunacion", "Spencer Davis"),
  "campana-dengue": photo("campana-dengue", "NIAID"),
  "campana-anemia": photo("campana-anemia", "Omar Lopez"),
  dengue: photo("dengue", "Amritanshu Sikdar"),
  vacunas: photo("vacunas", "Mufid Majnun"),
  "salud-mental": photo("salud-mental", "Nguyễn Tân"),
  embarazo: photo("embarazo", "Suhyeon Choi"),
  anemia: photo("anemia", "Zayed Ahmed Zadu"),
  respiratorias: photo("respiratorias", "Fran Jacquier"),
  inundacion: photo("inundacion", "June Admiraal"),
  habitos: photo("habitos", "Shelley Pauls"),
  "cita-essalud": photo("cita-essalud", "Vitaly Gariev"),
} satisfies Record<string, HealthPhoto>;
export type HealthPhotoId = keyof typeof healthPhotos;

/** Foto de una campaña local que se publicó sin imagen, según su tema. */
export const themePhotos: Record<string, HealthPhotoId> = {
  vacunacion: "campana-vacunacion",
  dengue: "campana-dengue",
  "salud-mental": "salud-mental",
  materna: "embarazo",
  infantil: "campana-anemia",
  nutricion: "anemia",
  ambiental: "inundacion",
  estacionales: "respiratorias",
  jornadas: "cita-essalud",
  bienestar: "habitos",
};

/** «Ana, Luis y Eva», sin repetir. */
export function photoAuthors(ids: HealthPhotoId[]): string {
  const names = [...new Set(ids.map((id) => healthPhotos[id].author))];
  return new Intl.ListFormat("es").format(names);
}
