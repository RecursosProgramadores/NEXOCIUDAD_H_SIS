// Fechas de calendario como claves "AAAA-MM-DD" calculadas en UTC: así el día nunca
// cambia por la zona horaria del servidor ni la del navegador.

export type CalendarView = "Día" | "Semana" | "Mes";

const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];
const WEEKDAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

function toDate(dateKey: string) {
  return new Date(`${dateKey}T00:00:00Z`);
}

function toKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(dateKey: string, days: number) {
  const date = toDate(dateKey);
  date.setUTCDate(date.getUTCDate() + days);
  return toKey(date);
}

/** Posición en una semana que empieza en lunes: 0 = lunes, 6 = domingo. */
function mondayIndex(dateKey: string) {
  return (toDate(dateKey).getUTCDay() + 6) % 7;
}

/** Días visibles en la vista. `null` son las casillas vacías previas al día 1 del mes. */
export function getCalendarDays(view: CalendarView, dateKey: string): (string | null)[] {
  if (view === "Día") return [dateKey];
  if (view === "Semana") {
    const monday = addDays(dateKey, -mondayIndex(dateKey));
    return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
  }
  const date = toDate(dateKey);
  const firstDay = `${dateKey.slice(0, 7)}-01`;
  const monthLength = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return [
    ...Array.from({ length: mondayIndex(firstDay) }, () => null),
    ...Array.from({ length: monthLength }, (_, index) => addDays(firstDay, index)),
  ];
}

export function moveCalendar(view: CalendarView, dateKey: string, direction: 1 | -1) {
  if (view === "Día") return addDays(dateKey, direction);
  if (view === "Semana") return addDays(dateKey, 7 * direction);
  const date = toDate(dateKey);
  return toKey(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + direction, 1)));
}

export function formatMonth(dateKey: string) {
  const date = toDate(dateKey);
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function formatCalendarDay(dateKey: string) {
  return `${WEEKDAYS[toDate(dateKey).getUTCDay()]} ${dateKey.slice(8)}`;
}

/** Día en Perú, que no cambia de hora: el desfase es siempre -05:00. */
export function toLimaDay(moment: string | number) {
  return toKey(new Date(new Date(moment).getTime() - 5 * 3_600_000));
}

/** «12 nov 2026». Sin Intl, para que servidor y navegador escriban lo mismo. */
export function formatDay(dateKey: string) {
  const date = toDate(dateKey);
  return `${date.getUTCDate()} ${formatShortMonth(dateKey)} ${date.getUTCFullYear()}`;
}

export function formatShortMonth(dateKey: string) {
  return (MONTHS[toDate(dateKey).getUTCMonth()] ?? "").slice(0, 3).toLowerCase();
}

/** «12 nov 2026, 14:30», en hora de Perú. */
export function formatMoment(moment: string) {
  const local = new Date(new Date(moment).getTime() - 5 * 3_600_000).toISOString();
  return `${formatDay(local.slice(0, 10))}, ${local.slice(11, 16)}`;
}
