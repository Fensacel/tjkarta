"use client";

import * as React from "react";
import {
  CircleMarker,
  MapContainer,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
  ZoomControl,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { LiveVehicleLayer, type CorridorEntry } from "@/components/live/live-vehicle-layer";
import { buildTrack, projectStopsOnTrack, type VehicleProjection } from "@/lib/utils/live-sim";
import { JAKARTA_CENTER } from "@/lib/utils/geo";
import { directionLabel } from "@/lib/utils/live-filter";
import { routeColor } from "@/lib/utils/route-color";
import type {
  LiveDirection,
  LiveSnapshot,
  LiveVehicle,
} from "@/types/transjakarta";
import type { IncidentSeverity } from "@/types/ops";
import {
  DEFAULT_MAP_LAYERS,
  type MapIncidentMarker,
  type MapLayers,
} from "@/lib/utils/map-layers";

/** Leaflet bounds tuple: `[[south, west], [north, east]]`. */
export type MapBounds = [[number, number], [number, number]] | null;

/** Re-exported so existing imports from this module keep working. */
export { DEFAULT_MAP_LAYERS };
export type { MapIncidentMarker, MapLayers };

/** Severity colour for the incident ring drawn on the map. */
const SEVERITY_COLOR: Record<IncidentSeverity, string> = {
  CRITICAL: "#EF4444",
  HIGH: "#F59E0B",
  MEDIUM: "#3B82F6",
  LOW: "#8B929E",
};

const OSM_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

/** Stop dots and line labels are only drawn for a couple of focused corridors. */
const MAX_FOCUSED_ROUTES = 2;
const MAX_STOP_DOTS = 400;

/**
 * Every corridor keeps its own line, in its own colour, so the map always shows
 * where each corridor runs. Emphasis has three tiers: the corridor(s) the user
 * selected/hovers are bright and thick, corridors outside the filter stay as
 * faint context, everything else is the quiet base layer.
 */
type LineTier = "active" | "base" | "context";

const LINE_STYLE: Record<LineTier, { weight: number; opacity: number }> = {
  active: { weight: 4.5, opacity: 0.95 },
  base: { weight: 3, opacity: 0.55 },
  context: { weight: 2, opacity: 0.14 },
};

/** Extra width of the white casing drawn under an emphasised corridor line. */
const CASING_EXTRA_WEIGHT = 4;

/** One corridor direction, ready to be drawn as a Leaflet polyline. */
interface CorridorLine {
  key: string;
  routeId: string;
  shortName: string;
  longName: string;
  direction: LiveDirection;
  positions: [number, number][];
  /** Midpoint of the polyline; the label anchor for a focused corridor. */
  labelPosition: [number, number] | null;
  color: string;
  weight: number;
  opacity: number;
  tier: LineTier;
}

/**
 * Pre-compute each corridor polyline so the animation loop only does maths.
 *
 * Corridors that ship GTFS `shapes.txt` geometry are drawn and simulated on the
 * road-aligned path; the remaining ones keep the stop-to-stop approximation.
 */
export function buildCorridorIndex(snapshot: LiveSnapshot): Map<string, CorridorEntry> {
  const index = new Map<string, CorridorEntry>();

  for (const route of snapshot.routes) {
    for (const corridor of route.corridors) {
      const stops = corridor.stops.map((stop) => ({ lat: stop.lat, lng: stop.lng }));
      const geometry =
        corridor.geometry && corridor.geometry.length >= 2
          ? corridor.geometry.map(([lat, lng]) => ({ lat, lng }))
          : null;
      const track = buildTrack(geometry ?? stops);

      index.set(`${route.id}|${corridor.direction}`, {
        track,
        positions: track.points.map((point) => [point.lat, point.lng] as [number, number]),
        // On shape geometry the halte must be snapped onto the path; on the
        // stop-to-stop fallback the track points *are* the halte.
        cumulativeStops: geometry ? projectStopsOnTrack(track, stops) : track.cum,
        stopNames: corridor.stops.map((stop) => stop.name),
      });
    }
  }

  return index;
}

/** Imperative viewport control: fits whenever the requested bounds change. */
function FitBounds({ bounds, token }: { bounds: MapBounds; token: number }) {
  const map = useMap();
  const lastKey = React.useRef("");

  React.useEffect(() => {
    if (!bounds) return;
    const key = `${token}|${JSON.stringify(bounds)}`;
    if (key === lastKey.current) return;
    lastKey.current = key;
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14 });
  }, [bounds, token, map]);

  return null;
}

/** Clicking empty map space clears the current vehicle selection. */
function MapClickHandler({ onMapClick }: { onMapClick?: () => void }) {
  useMapEvents({
    click: () => onMapClick?.(),
  });
  return null;
}

/** Imperative "centre on Jakarta" control; bumped by the toolbar button. */
function RecenterJakarta({
  token,
  zoom = 12,
}: {
  token: number;
  zoom?: number;
}) {
  const map = useMap();
  const lastToken = React.useRef(token);

  React.useEffect(() => {
    if (token === lastToken.current) return;
    lastToken.current = token;
    map.setView([JAKARTA_CENTER.lat, JAKARTA_CENTER.lng], zoom);
  }, [token, zoom, map]);

  return null;
}

export interface LiveMapProps {
  snapshot: LiveSnapshot;
  /** Vehicles passing the dashboard filters; the layer draws exactly these. */
  vehicles: LiveVehicle[];
  bounds: MapBounds;
  /** Corridors the user selected; empty means every corridor stays visible. */
  selectedRouteIds: string[];
  /** Corridor under the pointer in the list/panel; drawn as the active line. */
  hoveredRouteId?: string | null;
  selectedVehicleId?: string | null;
  paused?: boolean;
  rushHour?: boolean;
  /** Bump to force a refit even when the bounds are unchanged. */
  fitToken?: number;
  /** Bump to re-centre on the selected vehicle. */
  focusToken?: number;
  /** Bump to return the camera to central Jakarta. */
  recenterToken?: number;
  /** Layer visibility; every layer is on by default. */
  layers?: MapLayers;
  /** Reported incident locations drawn as severity-coloured rings. */
  incidents?: MapIncidentMarker[];
  className?: string;
  onVehicleSelect?: (vehicleId: string) => void;
  onIncidentSelect?: (incidentId: string) => void;
  onMapClick?: () => void;
  projectionsRef?: React.RefObject<Map<string, VehicleProjection>>;
}

function LiveMapCanvas({
  snapshot,
  vehicles,
  bounds,
  selectedRouteIds,
  hoveredRouteId = null,
  selectedVehicleId = null,
  paused = false,
  rushHour = false,
  fitToken = 0,
  focusToken = 0,
  recenterToken = 0,
  layers = DEFAULT_MAP_LAYERS,
  incidents = [],
  className,
  onVehicleSelect,
  onIncidentSelect,
  onMapClick,
  projectionsRef,
}: LiveMapProps) {
  const corridors = React.useMemo(() => buildCorridorIndex(snapshot), [snapshot]);
  const selected = React.useMemo(() => new Set(selectedRouteIds), [selectedRouteIds]);
  const hasSelection = selected.size > 0;

  const lines = React.useMemo<CorridorLine[]>(() => {
    const next: CorridorLine[] = [];

    for (const route of snapshot.routes) {
      for (const corridor of route.corridors) {
        const entry = corridors.get(`${route.id}|${corridor.direction}`);
        if (!entry) continue;

        const isFocused = selected.has(route.id) || hoveredRouteId === route.id;
        const tier: LineTier = isFocused ? "active" : hasSelection ? "context" : "base";
        const midpoint = entry.positions[Math.floor(entry.positions.length / 2)] ?? null;

        next.push({
          key: `${route.id}-${corridor.direction}`,
          routeId: route.id,
          shortName: route.shortName,
          longName: route.longName,
          direction: corridor.direction,
          positions: entry.positions,
          labelPosition: midpoint,
          color: routeColor(route.color),
          weight: LINE_STYLE[tier].weight,
          opacity: LINE_STYLE[tier].opacity,
          tier,
        });
      }
    }

    return next;
  }, [snapshot, corridors, selected, hasSelection, hoveredRouteId]);

  /** Context/base lines are drawn first, the emphasised ones last so they win. */
  const quietLines = React.useMemo(
    () => lines.filter((line) => line.tier !== "active"),
    [lines],
  );
  const activeLines = React.useMemo(() => lines.filter((line) => line.tier === "active"), [lines]);

  /**
   * Lines get a number label only when at most two corridors are emphasised, so
   * the map stays readable; the label sits on the outbound direction only.
   */
  const labelledRouteIds = React.useMemo(() => {
    const ids = new Set(activeLines.map((line) => line.routeId));
    if (ids.size === 0 || ids.size > MAX_FOCUSED_ROUTES) return new Set<string>();
    return ids;
  }, [activeLines]);

  /** Halte dots for the one or two corridors currently emphasised. */
  const stops = React.useMemo(() => {
    const focused = snapshot.routes.filter((route) =>
      hasSelection ? selected.has(route.id) : hoveredRouteId === route.id,
    );
    if (focused.length === 0 || focused.length > MAX_FOCUSED_ROUTES) return [];

    return focused
      .flatMap((route) =>
        route.corridors.flatMap((corridor) =>
          corridor.stops.map((stop) => ({
            key: `${route.id}-${corridor.direction}-${stop.id}`,
            lat: stop.lat,
            lng: stop.lng,
            color: routeColor(route.color),
          })),
        ),
      )
      .slice(0, MAX_STOP_DOTS);
  }, [snapshot, selected, hasSelection, hoveredRouteId]);

  return (
    <MapContainer
      center={[JAKARTA_CENTER.lat, JAKARTA_CENTER.lng]}
      zoom={12}
      scrollWheelZoom
      zoomControl={false}
      className={className}
      preferCanvas
    >
      <TileLayer
        url={OSM_URL}
        maxZoom={19}
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />

      <ZoomControl position="topright" />
      <FitBounds bounds={bounds} token={fitToken} />
      <RecenterJakarta token={recenterToken} />
      <MapClickHandler onMapClick={onMapClick} />

      {/* One line per corridor direction: colour = corridor, dashed = kembali. */}
      {layers.routes
        ? quietLines.map((line) => (
            <Polyline
              key={line.key}
              positions={line.positions}
              interactive={false}
              pathOptions={{
                color: line.color,
                weight: line.weight,
                opacity: line.opacity,
                dashArray: line.direction === "kembali" ? "6 8" : undefined,
                lineCap: "round",
                lineJoin: "round",
              }}
            />
          ))
        : null}

      {/* White casing keeps the emphasised corridors readable over the tiles. */}
      {layers.routes
        ? activeLines.map((line) => (
            <Polyline
              key={`casing-${line.key}`}
              positions={line.positions}
              interactive={false}
              pathOptions={{
                color: "#FFFFFF",
                weight: line.weight + CASING_EXTRA_WEIGHT,
                opacity: 0.75,
                lineCap: "round",
                lineJoin: "round",
              }}
            />
          ))
        : null}

      {layers.routes
        ? activeLines.map((line) => (
            <Polyline
              key={line.key}
              positions={line.positions}
              interactive={false}
              pathOptions={{
                color: line.color,
                weight: line.weight,
                opacity: line.opacity,
                dashArray: line.direction === "kembali" ? "6 8" : undefined,
                lineCap: "round",
                lineJoin: "round",
              }}
            >
              {labelledRouteIds.has(line.routeId) &&
              line.direction === "ke" &&
              line.labelPosition ? (
                <Tooltip
                  permanent
                  direction="center"
                  opacity={1}
                  className="tj-route-tooltip"
                  offset={[0, 0]}
                >
                  {line.shortName} - {directionLabel(line.direction)}
                </Tooltip>
              ) : null}
            </Polyline>
          ))
        : null}

      {layers.stops
        ? stops.map((stop) => (
            <CircleMarker
              key={stop.key}
              center={[stop.lat, stop.lng]}
              radius={3}
              interactive={false}
              pathOptions={{
                color: "#ffffff",
                weight: 1.25,
                fillColor: stop.color,
                fillOpacity: 1,
              }}
            />
          ))
        : null}

      {/* Reported incidents: severity ring with the incident code on hover. */}
      {layers.incidents
        ? incidents.map((incident) => (
            <CircleMarker
              key={incident.id}
              center={[incident.lat, incident.lng]}
              radius={7}
              pathOptions={{
                color: "#ffffff",
                weight: 2,
                fillColor: SEVERITY_COLOR[incident.severity],
                fillOpacity: 0.95,
              }}
              eventHandlers={{ click: () => onIncidentSelect?.(incident.id) }}
            >
              <Tooltip direction="top" className="tj-veh-tooltip" opacity={1}>
                <span className="tj-veh-tooltip__title">{incident.code}</span>
                <span className="tj-veh-tooltip__meta">{incident.label}</span>
              </Tooltip>
            </CircleMarker>
          ))
        : null}

      {layers.vehicles ? (
        <LiveVehicleLayer
          snapshot={snapshot}
          vehicles={vehicles}
          corridors={corridors}
          paused={paused}
          rushHour={rushHour}
          selectedVehicleId={selectedVehicleId}
          focusToken={focusToken}
          onSelect={onVehicleSelect}
          projectionsRef={projectionsRef}
        />
      ) : null}
    </MapContainer>
  );
}

/** Leaflet only runs in the browser, so the screen loads this with `ssr: false`. */
const LiveMap = React.memo(LiveMapCanvas);

export default LiveMap;
