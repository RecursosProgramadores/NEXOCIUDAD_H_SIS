import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Map as LeafletMap, Marker } from "leaflet";
import { LocateFixed } from "lucide-react";

import { Button } from "@/components/ui/button";
import { kindNames, type MapKind } from "@/lib/map-items";
import { cityCenter, getMapConfig, type Coordinates } from "@/lib/map-config";
import { BusinessMark, InstitutionMark, KindMark } from "./map-kind";

type Leaflet = typeof import("leaflet");
type Placed = { marker: Marker; host: HTMLElement; shift: number };
export type MapRoute = { key: string; path: Coordinates[]; color?: string };

export type MapPoint = {
  key: string;
  kind: MapKind;
  title: string;
  point: Coordinates;
  /** Tipo de institución: cambia el icono del marcador. */
  institution?: string | undefined;
  /** Tipo de comercio: cambia el icono del marcador. */
  business?: string | undefined;
  /** Marcador propio, con su nombre para quien no lo ve. */
  mark?: ReactNode;
  label?: string | undefined;
};

/** Separación entre marcadores del mismo punto, para que ninguno tape a otro. */
const SPREAD = 38;
/** Ancho que ocupa la ficha sobre el mapa, con su margen. */
const CARD_SPACE = 370;

const canAnimate = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** En un mapa bajo, un nivel menos: así caben los tres distritos al abrir. */
const cityZoom = (map: LeafletMap) => (map.getSize().y < 480 ? 12 : 13);

/**
 * Mapa con Leaflet y OpenStreetMap. Leaflet se descarga solo en el navegador: el servidor dibuja
 * el marco vacío. No sabe de dónde salen los datos; quien lo usa debe ofrecer también una lista.
 */
export function MapView({
  points,
  routes = [],
  selected,
  focus = null,
  onSelect,
  children,
}: {
  points: MapPoint[];
  /** Recorridos comprobados. Nunca se trazan uniendo puntos sueltos. */
  routes?: MapRoute[];
  selected: string | null;
  /** Punto al que se mueve el mapa; `null` es la ciudad. Otro `request` repite el movimiento. */
  focus?: { point: Coordinates; zoom: number; request?: number } | null;
  onSelect: (key: string) => void;
  /** Se dibuja encima del mapa, como la ficha del marcador elegido. */
  children?: ReactNode;
}) {
  const container = useRef<HTMLDivElement>(null);
  const placed = useRef(new Map<string, Placed>());
  const [ready, setReady] = useState<{ L: Leaflet; map: LeafletMap } | null>(null);
  const [hosts, setHosts] = useState<ReadonlyMap<string, HTMLElement>>(new Map());
  const [problem, setProblem] = useState("");

  useEffect(() => {
    const markers = placed.current;
    let cancelled = false;
    let map: LeafletMap | undefined;
    async function start() {
      const [{ default: L }] = await Promise.all([
        import("leaflet"),
        import("leaflet/dist/leaflet.css"),
      ]);
      if (cancelled || !container.current) return;
      const animate = canAnimate();
      map = L.map(container.current, {
        // La rueda debe desplazar la página, no quedarse atrapada en el mapa.
        scrollWheelZoom: false,
        zoomControl: false,
        minZoom: 9,
        zoomAnimation: animate,
        fadeAnimation: animate,
        markerZoomAnimation: animate,
      });
      L.control.zoom({ zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(map);
      map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
      map.setView(cityCenter, cityZoom(map), { animate: false });
      const config = getMapConfig();
      if (config) {
        let loaded = false;
        L.tileLayer(config.tileUrl, { maxZoom: config.maxZoom, attribution: config.attribution })
          .on("tileload", () => {
            loaded = true;
            setProblem("");
          })
          .on("tileerror", () => {
            if (!loaded)
              setProblem(
                "No se pudo cargar el fondo del mapa. Revisa tu conexión; la lista sigue disponible.",
              );
          })
          .addTo(map);
      }
      setReady({ L, map });
    }
    start().catch((error: unknown) => {
      console.error(error);
      if (!cancelled) setProblem("No se pudo abrir el mapa. La lista tiene la misma información.");
    });
    return () => {
      cancelled = true;
      map?.remove();
      markers.clear();
      setReady(null);
      setHosts(new Map());
    };
  }, []);

  const [latitude, longitude] = focus?.point ?? cityCenter;
  const zoom = focus?.zoom;
  const request = focus?.request;
  useEffect(() => {
    if (!ready) return;
    ready.map.setView([latitude, longitude], zoom ?? cityZoom(ready.map), {
      // Desde la lista salta sin animar, para poder dejar sitio a la ficha justo después.
      animate: request === undefined && canAnimate(),
    });
  }, [ready, latitude, longitude, zoom, request]);

  // Solo se crean y quitan los marcadores que cambian: así el foco del teclado no se pierde
  // cuando la información se actualiza sola.
  useEffect(() => {
    if (!ready) return;
    const { L, map } = ready;
    const markers = placed.current;
    const keys = new Set(points.map(({ key }) => key));
    for (const [key, { marker }] of markers) {
      if (keys.has(key)) continue;
      marker.remove();
      markers.delete(key);
    }
    const together = new Map<string, string[]>();
    for (const { key, point } of points) {
      const spot = point.join();
      together.set(spot, [...(together.get(spot) ?? []), key]);
    }
    for (const { key, point } of points) {
      const group = together.get(point.join()) ?? [key];
      const shift = (group.indexOf(key) - (group.length - 1) / 2) * SPREAD;
      const current = markers.get(key);
      const host = current?.host ?? document.createElement("div");
      const icon = () =>
        L.divIcon({
          html: host,
          className: "nc-marker-slot",
          iconSize: [40, 48],
          iconAnchor: [20 - shift, 48],
        });
      if (current) {
        current.marker.setLatLng(point);
        if (current.shift !== shift) current.marker.setIcon(icon());
        markers.set(key, { ...current, shift });
      } else {
        const marker = L.marker(point, { icon: icon(), keyboard: false }).addTo(map);
        markers.set(key, { marker, host, shift });
      }
    }
    setHosts(new Map([...markers].map(([key, { host }]) => [key, host])));
  }, [ready, points]);

  const routeKey = JSON.stringify(routes);
  useEffect(() => {
    if (!ready) return;
    const { L, map } = ready;
    const lines = (JSON.parse(routeKey) as MapRoute[]).map(({ path, color = "#00B4A6" }) =>
      L.polyline(path, { color, weight: 5, opacity: 0.9, interactive: false }).addTo(map),
    );
    return () => lines.forEach((line) => line.remove());
  }, [ready, routeKey]);

  useEffect(() => {
    for (const [key, { marker }] of placed.current)
      marker.setZIndexOffset(key === selected ? 1000 : 0);
  }, [selected, hosts]);

  // En pantallas anchas la ficha ocupa la derecha del mapa: el marcador se aparta de ella.
  useEffect(() => {
    const chosen = selected === null ? undefined : placed.current.get(selected);
    if (!ready || !chosen || ready.map.getSize().x < CARD_SPACE * 1.6) return;
    ready.map.panInside(chosen.marker.getLatLng(), {
      paddingTopLeft: [40, 70],
      paddingBottomRight: [CARD_SPACE, 40],
      animate: canAnimate(),
    });
  }, [ready, selected, request]);

  return (
    <div className="nc-map-frame">
      <div
        ref={container}
        className="nc-map-canvas"
        role="region"
        aria-label="Mapa de Huánuco. Las flechas lo mueven; más y menos lo acercan o alejan."
      />
      {points.map(({ key, kind, title, institution, business, mark, label }) => {
        const host = hosts.get(key);
        return (
          host &&
          createPortal(
            <button
              type="button"
              className="nc-map-pin"
              data-map-key={key}
              aria-label={`${label ?? kindNames[kind].one}: ${title}`}
              aria-pressed={key === selected}
              title={title}
              onClick={() => onSelect(key)}
            >
              {mark ? (
                mark
              ) : institution ? (
                <InstitutionMark type={institution} />
              ) : business ? (
                <BusinessMark type={business} />
              ) : (
                <KindMark kind={kind} />
              )}
            </button>,
            host,
            key,
          )
        );
      })}
      {ready && (
        <Button
          type="button"
          variant="outline"
          className="nc-map-center"
          onClick={() =>
            ready.map.setView(cityCenter, cityZoom(ready.map), { animate: canAnimate() })
          }
        >
          <LocateFixed />
          Centrar en Huánuco
        </Button>
      )}
      <p className="nc-map-problem" role="status">
        {problem || (!ready && "Cargando el mapa…")}
      </p>
      {children}
    </div>
  );
}
