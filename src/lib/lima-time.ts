// Hora de Perú. Único sitio donde se convierte: el resto de la aplicación usa estas funciones.
//
// Perú no cambia de hora, así que el desfase es siempre -05:00. Nada depende de la zona horaria
// del servidor ni de la del navegador.
export const LIMA = "America/Lima";
export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

/** El reloj de Perú con forma de fecha ISO. La «Z» final no vale: solo sirve para recortarlo. */
const clock = (moment: string | number) =>
  new Date(new Date(moment).getTime() - 5 * HOUR).toISOString();

/** «2026-12-22». */
export const toLimaDay = (moment: string | number) => clock(moment).slice(0, 10);
/** «18:00». */
export const toLimaTime = (moment: string | number) => clock(moment).slice(11, 16);
/** «2026-12-22T18:00:00-05:00». */
export const toLimaIso = (moment: string | number) => `${clock(moment).slice(0, 19)}-05:00`;
/** «2026-12-22T18:00», como lo escribe un campo de fecha y hora. */
export const toLimaInput = (moment: string | number) => clock(moment).slice(0, 16);

/** Hoy en Perú, como «2026-12-22». */
export const limaToday = (now = Date.now()) => toLimaDay(now);

/** Momento de un día y una hora de Perú. */
export const fromLima = (day: string, time = "00:00", seconds = "00") =>
  new Date(`${day}T${time}:${seconds}-05:00`);
export const fromLimaInput = (local: string) => new Date(`${local}:00-05:00`).toISOString();

/** Primer y último instante de un día en Perú. */
export const limaDayStart = (day: string) => `${day}T00:00:00-05:00`;
export const limaDayEnd = (day: string) => `${day}T23:59:59.999-05:00`;
