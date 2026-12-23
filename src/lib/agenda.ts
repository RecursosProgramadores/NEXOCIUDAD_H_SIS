// Agenda ciudadana: filtros, rótulos y archivo de calendario. Sin interfaz: se prueba por separado.
import type { CityItem, Confirmation } from "@/lib/city-content";
import { toLimaDay } from "@/lib/calendar";
import { ALL_DISTRICTS } from "@/lib/district-choice";
import { normalizeText } from "@/lib/nexociudad-data";

export type AgendaItem = CityItem & { type: "event"; days: { first: string; last: string } };

export const eventTypeLabels: Record<string, string> = {
  cuadrilla: "Cuadrilla",
  misa: "Celebración religiosa",
  concierto: "Concierto",
  feria: "Feria",
  desfile: "Desfile o pasacalle",
  salud: "Campaña de salud",
  taller: "Taller",
  deporte: "Deporte",
  otro: "Otra actividad",
};

export const confirmationLabels: Record<
  Confirmation | "finished",
  { label: string; tone: string }
> = {
  confirmed: { label: "Fecha confirmada", tone: "confirmed" },
  pending_confirmation: { label: "Fecha por confirmar", tone: "pending" },
  changed: { label: "Modificada", tone: "changed" },
  cancelled: { label: "Cancelada", tone: "cancelled" },
  finished: { label: "Finalizada", tone: "finished" },
};

export const PENDING_LOCATION = "Ubicación pendiente de verificación";

export type AgendaFilters = {
  q: string;
  district: string;
  /** Vacío: todas. */
  category: string;
  /** Vacío: todos. */
  type: string;
};

export const emptyFilters: AgendaFilters = {
  q: "",
  district: ALL_DISTRICTS,
  category: "",
  type: "",
};

export function isAgendaItem(item: CityItem): item is AgendaItem {
  return item.type === "event" && item.days !== null;
}

/** Eventos de la agenda, en orden de inicio. */
export function agendaItems(items: CityItem[]): AgendaItem[] {
  return items
    .filter(isAgendaItem)
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date) || a.title.localeCompare(b.title));
}

export function filterAgenda(items: AgendaItem[], filters: AgendaFilters): AgendaItem[] {
  const term = normalizeText(filters.q.trim());
  return items.filter((item) => {
    // Lo que vale para toda la ciudad aparece en cualquier distrito.
    if (filters.district !== ALL_DISTRICTS && item.district !== null) {
      if (item.district !== filters.district) return false;
    }
    if (filters.category && item.category !== filters.category) return false;
    if (filters.type && (item.agenda?.eventType ?? "otro") !== filters.type) return false;
    if (!term) return true;
    const agenda = item.agenda;
    return normalizeText(
      [
        item.title,
        item.summary,
        item.district ?? "toda la ciudad",
        agenda?.venue,
        agenda?.organizer,
        agenda?.group?.name,
        agenda?.startPoint,
        agenda?.endPoint,
        ...(agenda?.stops ?? []),
      ].join(" "),
    ).includes(term);
  });
}

export const occursOn = (item: AgendaItem, day: string) =>
  item.days.first <= day && day <= item.days.last;

export const isMultiDay = (item: AgendaItem) => item.days.first !== item.days.last;

/** Aún no terminó. La base ya lo filtra; esto cubre lo que vence con la página abierta. */
export const isUpcoming = (item: CityItem, now: number) =>
  item.until === null || Date.parse(item.until) > now;

/** Cuadrillas de la temporada navideña: del 1 de diciembre al 31 de enero. */
export function isChristmasSeason(item: AgendaItem) {
  if (item.agenda?.eventType !== "cuadrilla") return false;
  const month = item.days.first.slice(5, 7);
  return month === "12" || month === "01";
}

/** «18:00», en hora de Perú. */
export function formatTime(moment: string) {
  return new Date(Date.parse(moment) - 5 * 3_600_000).toISOString().slice(11, 16);
}

/** «6:00 p. m.» en hora de Perú, como se escribe en Huánuco. */
export function formatClock(moment: string) {
  const [hours = 0, minutes = 0] = formatTime(moment).split(":").map(Number);
  const suffix = hours < 12 ? "a. m." : "p. m.";
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

/** Recorrido en una línea: «Plaza de Armas → Jr. Dos de Mayo → Iglesia San Francisco». */
export function routeSummary(item: CityItem): string | null {
  const agenda = item.agenda;
  if (!agenda) return null;
  const steps = [agenda.startPoint, ...agenda.stops, agenda.endPoint].filter(
    (step): step is string => Boolean(step),
  );
  return steps.length > 1 ? steps.join(" → ") : null;
}

// --- Añadir al calendario (iCalendar, RFC 5545) ---

const escapeText = (text: string) =>
  text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

const utcStamp = (moment: string | number) =>
  new Date(moment)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");

const dayStamp = (day: string) => day.replace(/-/g, "");

/** Corta las líneas a 75 octetos, como pide el formato. */
function fold(line: string) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  for (const char of line) {
    const limit = parts.length === 0 ? 75 : 74;
    if (new TextEncoder().encode(current + char).length > limit) {
      parts.push(current);
      current = char;
    } else current += char;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** Archivo .ics de un evento. `url` es la ficha pública; `now` fija la marca de creación. */
export function toIcs(item: CityItem, url: string, now = Date.now()): string {
  const agenda = item.agenda;
  const start = agenda?.startsAt ?? item.date;
  const allDay = agenda?.allDay ?? false;
  const lastDay = item.days?.last ?? toLimaDay(start);
  const end =
    agenda?.endsAt ?? new Date(Date.parse(start) + (allDay ? 86_400_000 : 7_200_000)).toISOString();
  const nextDay = new Date(`${lastDay}T00:00:00Z`);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  const where = [agenda?.venue ?? agenda?.startPoint, item.district].filter(Boolean).join(", ");
  const notes = [
    item.summary,
    agenda ? confirmationLabels[agenda.confirmation].label : null,
    agenda?.changeNote,
    routeSummary(item) && `Recorrido: ${routeSummary(item)}`,
    "Confirma la fecha y el lugar antes de asistir.",
    url,
  ].filter(Boolean);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NexoCiudad//Agenda Huanuco//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${item.ref}@nexociudad.pe`,
    `DTSTAMP:${utcStamp(now)}`,
    ...(allDay
      ? [
          `DTSTART;VALUE=DATE:${dayStamp(toLimaDay(start))}`,
          `DTEND;VALUE=DATE:${dayStamp(nextDay.toISOString().slice(0, 10))}`,
        ]
      : [`DTSTART:${utcStamp(start)}`, `DTEND:${utcStamp(end)}`]),
    `SUMMARY:${escapeText(agenda?.cancelled ? `CANCELADA · ${item.title}` : item.title)}`,
    ...(where ? [`LOCATION:${escapeText(where)}`] : []),
    `DESCRIPTION:${escapeText(notes.join("\n"))}`,
    `URL:${url}`,
    `STATUS:${agenda?.cancelled ? "CANCELLED" : agenda?.confirmation === "confirmed" ? "CONFIRMED" : "TENTATIVE"}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

/** Descarga el .ics en el navegador. No usa ningún servicio externo. */
export function downloadIcs(item: CityItem, url: string) {
  const blob = new Blob([toIcs(item, url)], { type: "text/calendar;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${item.ref}.ics`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
