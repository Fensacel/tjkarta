"use client";

import * as React from "react";
import L from "leaflet";
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import "leaflet/dist/leaflet.css";
import { cn } from "@/lib/utils/cn";

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  label: string;
  description?: string;
  href?: string;
  active?: boolean;
  /** `bus` renders the fleet pin variant with a status colour. */
  variant?: "stop" | "bus";
  /** Operational status used by the fleet pin colour. */
  status?: string;
  /** GPS fixes older than the freshness window render dimmed. */
  stale?: boolean;
}

export interface MapLine {
  id: string;
  positions: [number, number][];
  color: string;
  dashed?: boolean;
  weight?: number;
}

export interface MapCanvasProps {
  center: [number, number];
  zoom?: number;
  bounds?: [[number, number], [number, number]] | null;
  markers?: MapMarkerItem[];
  lines?: MapLine[];
  userPosition?: { lat: number; lng: number } | null;
  cluster?: boolean;
  className?: string;
  onMarkerSelect?: (id: string) => void;
  onViewChange?: (center: [number, number], zoom: number) => void;
}

const OSM_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

function stopIcon(active: boolean): L.DivIcon {
  return L.divIcon({
    className: "",
    html: `<span class="tj-stop-pin" data-active="${active ? "true" : "false"}"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    popupAnchor: [0, -10],
  });
}

const userIcon = L.divIcon({
  className: "",
  html: '<span class="tj-user-pin"></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

/**
 * Fleet pins: colour encodes the operational status and a dimmed outline marks
 * a stale (last-known) GPS fix. Never used to imply live tracking.
 */
function busIcon(status: string | undefined, stale: boolean): L.DivIcon {
  return L.divIcon({
    className: "",
    html: `<span class="tj-bus-pin" data-status="${status ?? "UNKNOWN"}" data-stale="${
      stale ? "true" : "false"
    }"></span>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    popupAnchor: [0, -12],
  });
}

/** Imperative map operations: bounds fitting and viewport sync. */
function MapController({
  center,
  zoom,
  bounds,
  onViewChange,
}: {
  center: [number, number];
  zoom: number;
  bounds?: [[number, number], [number, number]] | null;
  onViewChange?: (center: [number, number], zoom: number) => void;
}) {
  const map = useMap();
  const lastFit = React.useRef<string>("");

  React.useEffect(() => {
    if (!bounds) return;
    const key = JSON.stringify(bounds);
    if (key === lastFit.current) return;
    lastFit.current = key;
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
  }, [bounds, map]);

  React.useEffect(() => {
    if (bounds) return;
    map.setView(center, zoom, { animate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center[0], center[1], zoom, map]);

  useMapEvents({
    moveend: () => {
      if (!onViewChange) return;
      const next = map.getCenter();
      onViewChange([next.lat, next.lng], map.getZoom());
    },
  });

  return null;
}

/** Marker popup body shared by clustered and standalone markers. */
function MarkerPopup({ marker }: { marker: MapMarkerItem }) {
  return (
    <div className="min-w-[10rem] text-sm">
      <p className="font-display font-semibold leading-snug">{marker.label}</p>
      {marker.description ? (
        <p className="mt-0.5 text-xs text-muted-foreground">{marker.description}</p>
      ) : null}
      {marker.href ? (
        <a
          href={marker.href}
          className="mt-1.5 inline-block text-xs font-medium text-primary hover:underline"
        >
          Lihat detail
        </a>
      ) : null}
    </div>
  );
}

export function MapCanvas({
  center,
  zoom = 12,
  bounds = null,
  markers = [],
  lines = [],
  userPosition = null,
  cluster = false,
  className,
  onMarkerSelect,
  onViewChange,
}: MapCanvasProps) {
  const pins = markers.map((marker) => (
    <Marker
      key={marker.id}
      position={[marker.lat, marker.lng]}
      icon={
        marker.variant === "bus"
          ? busIcon(marker.status, Boolean(marker.stale))
          : stopIcon(Boolean(marker.active))
      }
      eventHandlers={{
        click: () => onMarkerSelect?.(marker.id),
      }}
    >
      <Popup>
        <MarkerPopup marker={marker} />
      </Popup>
    </Marker>
  ));

  return (
    <div
      className={cn(
        "relative h-[22rem] w-full overflow-hidden rounded-2xl border border-border bg-muted sm:h-[26rem]",
        className,
      )}
    >
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom
        className="h-full w-full"
        preferCanvas
      >
        <TileLayer
          url={OSM_URL}
          maxZoom={19}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />

        <MapController
          center={center}
          zoom={zoom}
          bounds={bounds}
          onViewChange={onViewChange}
        />

        {lines.map((line) => (
          <Polyline
            key={line.id}
            positions={line.positions}
            pathOptions={{
              color: line.color,
              weight: line.weight ?? 4,
              opacity: 0.9,
              dashArray: line.dashed ? "6 8" : undefined,
              lineCap: "round",
              lineJoin: "round",
            }}
          />
        ))}

        {cluster && pins.length > 0 ? (
          <MarkerClusterGroup chunkedLoading maxClusterRadius={48}>
            {pins}
          </MarkerClusterGroup>
        ) : (
          pins
        )}

        {userPosition ? (
          <CircleMarker
            center={[userPosition.lat, userPosition.lng]}
            radius={14}
            pathOptions={{ color: "#2563eb", fillColor: "#2563eb", fillOpacity: 0.15, weight: 1 }}
          />
        ) : null}

        {userPosition ? (
          <Marker position={[userPosition.lat, userPosition.lng]} icon={userIcon}>
            <Popup>Posisi Anda (perkiraan)</Popup>
          </Marker>
        ) : null}
      </MapContainer>

      {lines.length === 0 && markers.length === 0 ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-background/60 text-sm text-muted-foreground">
          Tidak ada titik untuk ditampilkan pada peta.
        </div>
      ) : null}
    </div>
  );
}

export default MapCanvas;