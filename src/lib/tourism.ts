// Reglas del catálogo turístico que comparten la web pública y el panel.

/** Categorías combinables. Los códigos son los que admite la base. */
export const topicNames: Record<string, string> = {
  arqueologia: "Arqueología",
  "patrimonio-historico": "Patrimonio histórico",
  "arquitectura-religiosa": "Arquitectura religiosa",
  naturaleza: "Naturaleza",
  cataratas: "Cataratas",
  cuevas: "Cuevas",
  lagunas: "Lagunas",
  "aguas-termales": "Aguas termales o sulfurosas",
  miradores: "Miradores",
  "areas-protegidas": "Parques y áreas protegidas",
  "cultura-viva": "Cultura viva",
  gastronomia: "Gastronomía y productos locales",
  aventura: "Aventura",
  museos: "Museos",
  "turismo-comunitario": "Turismo comunitario",
};

const youtubeHosts = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "www.youtube-nocookie.com",
]);

/** Identificador de un video a partir de su enlace o del propio identificador. */
export function parseYoutubeId(text: string): string | undefined {
  const value = text.trim();
  const valid = (id: string | null | undefined) => (id && /^[\w-]{11}$/.test(id) ? id : undefined);
  if (valid(value)) return value;
  if (!URL.canParse(value)) return undefined;
  const url = new URL(value);
  if (!/^https?:$/.test(url.protocol) || !youtubeHosts.has(url.hostname)) return undefined;
  const [first, second] = url.pathname.split("/").filter(Boolean);
  if (url.hostname === "youtu.be") return valid(first);
  if (first === "watch") return valid(url.searchParams.get("v"));
  return ["embed", "shorts", "live"].includes(first ?? "") ? valid(second) : undefined;
}

export const youtubeUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
export const youtubeThumbnail = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
/** Reproductor oficial en modo de privacidad mejorada. */
export const youtubeEmbed = (id: string) =>
  `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;

/** «21 de diciembre de 2026», a partir de una fecha sin hora. */
export function formatFullDate(day: string): string {
  return new Intl.DateTimeFormat("es-PE", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  );
}
