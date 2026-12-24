// Fondo del mapa. Por defecto, OpenStreetMap; se cambia con variables públicas, sin tocar código.
//
// Las teselas de OpenStreetMap son un servicio comunitario: exigen atribución visible y no
// admiten descargas masivas. Si la web crece, hay que contratar o alojar otro proveedor.
export type Coordinates = [latitude: number, longitude: number];
export type MapConfig = { tileUrl: string; attribution: string; maxZoom: number };

const openStreetMap: MapConfig = {
  tileUrl: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
  maxZoom: 19,
};

/** `VITE_MAP_TILE_URL=off` deja el mapa sin fondo externo. Otro proveedor exige su atribución. */
export function getMapConfig(env: Record<string, unknown> = import.meta.env): MapConfig | null {
  const tileUrl = String(env["VITE_MAP_TILE_URL"] ?? "").trim();
  if (!tileUrl || tileUrl === openStreetMap.tileUrl) return openStreetMap;
  if (tileUrl === "off") return null;
  const attribution = String(env["VITE_MAP_ATTRIBUTION"] ?? "").trim();
  if (!attribution) throw new Error("VITE_MAP_TILE_URL necesita VITE_MAP_ATTRIBUTION.");
  return { tileUrl, attribution, maxZoom: Number(env["VITE_MAP_MAX_ZOOM"]) || 19 };
}

/** Vista inicial y destino de «Centrar en Huánuco». */
export const cityCenter: Coordinates = [-9.9167, -76.2333];

/**
 * Centro urbano de cada distrito. Solo encuadra el mapa al filtrar: nunca sitúa contenido.
 * Datos de OpenStreetMap (ODbL): Huánuco, Paucarbamba (Amarilis) y Cayhuayna (Pillco Marca).
 */
export const districtCenters: Record<string, Coordinates> = {
  Huánuco: [-9.9293255, -76.2394845],
  Amarilis: [-9.9448851, -76.242694],
  "Pillco Marca": [-9.9609973, -76.2467742],
};
