// Piezas que comparten las filas de la base: distrito, fuente, punto en el mapa, fotos y videos.
import { z } from "zod";

import type { Fact, TourismPhoto, TourismVideo } from "@/lib/city-item";
import type { Coordinates } from "@/lib/map-config";

export const named = z.object({ name: z.string() }).nullable();
export const category = z.object({ slug: z.string() });
export const source = z.object({ name: z.string(), url: z.string().nullable() }).nullable();
export const common = {
  slug: z.string(),
  summary: z.string(),
  verification: z.enum(["unverified", "verified", "official"]),
  source_url: z.string().nullable(),
  updated_at: z.string(),
  district: named,
  source,
};

export function toSource(row: { source: z.infer<typeof source>; source_url: string | null }) {
  const url = row.source_url ?? row.source?.url ?? null;
  // Una fuente aún sin habilitar no da su nombre: el registro de salud lo lleva escrito.
  const known = url?.includes("renipress") ? "RENIPRESS, SUSALUD" : undefined;
  const name = row.source?.name ?? known ?? (url ? new URL(url).hostname : "NexoCiudad");
  return { name, url };
}

export function facts(
  ...items: [label: string, value: string | null | undefined, href?: string | undefined][]
) {
  return items.flatMap(([label, value, href]): Fact[] =>
    value ? [{ label, value, ...(href ? { href } : {}) }] : [],
  );
}

export const coordinates = { latitude: z.number().nullable(), longitude: z.number().nullable() };

export function toPoint(row: { latitude: number | null; longitude: number | null } | null) {
  return row && row.latitude !== null && row.longitude !== null
    ? ([row.latitude, row.longitude] satisfies Coordinates)
    : null;
}

/** Dato «Punto en el mapa», con enlace. Vacío si no hay punto. */
export function pointFacts(point: Coordinates | null): Fact[] {
  if (!point) return [];
  const [latitude, longitude] = point;
  const href = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=18/${latitude}/${longitude}`;
  return [{ label: "Punto en el mapa", value: "Abrir en OpenStreetMap", href }];
}

/** Lugar enlazado a un evento o servicio. Si no está publicado, la base devuelve null. */
export const venue = z
  .object({ name: z.string(), address: z.string().nullable(), ...coordinates })
  .nullable();

export const text = z.string().nullish().default(null);
export const phoneHref = (phone: string | null) =>
  phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : undefined;

/** Una foto o un video enlazado, tal como llega de la base. */
type MediaRow = {
  kind: "image" | "video";
  url: string;
  youtube_id: string | null;
  title: string;
  alt_text: string | null;
  author: string | null;
  license: string | null;
  license_url: string | null;
  source_url: string | null;
  is_official: boolean;
};

/** Una foto sin autoría o licencia no se muestra, aunque llegara aprobada. */
export const toPhotos = (rows: MediaRow[]) =>
  rows.flatMap((item): TourismPhoto[] =>
    item.kind === "image" && item.author && item.license && item.alt_text
      ? [
          {
            url: item.url,
            alt: item.alt_text,
            author: item.author,
            license: item.license,
            licenseUrl: item.license_url,
            sourceUrl: item.source_url,
          },
        ]
      : [],
  );

export const toVideos = (rows: MediaRow[]) =>
  rows.flatMap((item): TourismVideo[] =>
    item.kind === "video" && item.youtube_id && item.author
      ? [
          {
            id: item.youtube_id,
            title: item.title,
            channel: item.author,
            official: item.is_official,
          },
        ]
      : [],
  );
