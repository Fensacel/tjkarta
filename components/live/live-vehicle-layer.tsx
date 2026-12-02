"use client";

import * as React from "react";
import L from "leaflet";
import "leaflet.markercluster";
import { useMap } from "react-leaflet";
import {
  clusterIcon,
  vehicleMarkerIcon,
  vehicleTooltipHtml,
} from "@/lib/utils/live-markers";
import { projectVehicle, type CorridorTrack, type VehicleProjection } from "@/lib/utils/live-sim";
import { routeColor } from "@/lib/utils/route-color";
import type { LiveRoute, LiveSnapshot, LiveVehicle } from "@/types/transjakarta";

/** Everything the layer needs to place a vehicle on one corridor direction. */
export interface CorridorEntry {
  track: CorridorTrack;
  /** `[lat, lng]` pairs for the Leaflet polyline (road shape when available). */
  positions: [number, number][];
  /** Cumulative travel distance of each halte along the track. */
  cumulativeStops: number[];
  /** Halte names, indexed like `cumulativeStops`. */
  stopNames: string[];
}

interface VehicleEntry {
  marker: L.Marker;
  /** Simulation time corresponding to the vehicle's current offset. */
  plannedAtMs: number;
  /** Dwell and passenger exchange carried over when the simulation is rebased. */
  initialState?: Pick<
    VehicleProjection,
    | "isStoppedAtStop"
    | "lastStopIndex"
    | "dwellRemainingSec"
    | "boardedPassengers"
    | "alightedPassengers"
  >;
  /** Marker root element, resolved lazily once Leaflet renders the pin. */
  root: HTMLElement | null;
  /** Bus body inside the pin; rotated as the vehicle advances. */
  body: HTMLElement | null;
  vehicle: LiveVehicle;
  projection: VehicleProjection | null;
}

export interface LiveVehicleLayerProps {
  snapshot: LiveSnapshot;
  /** Vehicles passing the dashboard filters; the layer draws exactly these. */
  vehicles: LiveVehicle[];
  corridors: Map<string, CorridorEntry>;
  paused?: boolean;
  rushHour?: boolean;
  /** Highlighted vehicle: its pin grows a ring and rises above the cluster. */
  selectedVehicleId?: string | null;
  /** Bumped when the user asks to re-centre on the selected vehicle. */
  focusToken?: number;
  onSelect?: (vehicleId: string) => void;
  /**
   * Projections are published into this map instead of React state so the
   * animation loop never triggers a re-render of the dashboard.
   */
  projectionsRef?: React.RefObject<Map<string, VehicleProjection>>;
}

const corridorKey = (routeId: string, direction: string) => `${routeId}|${direction}`;

/** Vehicles above this count are painted at ~10 fps instead of ~15 fps. */
const HEAVY_FLEET = 220;

/**
 * Paint cadence by zoom. A bus moves well under one pixel per frame while the
 * map is zoomed out, so the loop backs off there and only runs at full speed
 * once individual pins are readable.
 */
function paintInterval(zoom: number, fleetSize: number): number {
  if (zoom <= 11) return 500;
  if (zoom <= 13) return 250;
  return fleetSize > HEAVY_FLEET ? 100 : 66;
}

/**
 * Cluster configuration tuned for a few hundred simulated buses. Chunked
 * loading keeps the first paint short, clustering stops at z16 so single buses
 * stay individually reachable, and the bubble carries only the child count.
 */
function createClusterGroup(): L.MarkerClusterGroup {
  return L.markerClusterGroup({
    showCoverageOnHover: false,
    zoomToBoundsOnClick: true,
    spiderfyOnMaxZoom: false,
    spiderfyOnEveryZoom: false,
    removeOutsideVisibleBounds: true,
    animate: false,
    animateAddingMarkers: false,
    chunkedLoading: true,
    chunkInterval: 120,
    disableClusteringAtZoom: 16,
    maxClusterRadius: 56,
    iconCreateFunction: (cluster) => clusterIcon(cluster.getChildCount()),
  });
}

export function LiveVehicleLayer({
  snapshot,
  vehicles,
  corridors,
  paused = false,
  rushHour = false,
  selectedVehicleId = null,
  focusToken = 0,
  onSelect,
  projectionsRef,
}: LiveVehicleLayerProps) {
  const map = useMap();
  const entries = React.useRef(new Map<string, VehicleEntry>());
  const cluster = React.useMemo(createClusterGroup, []);
  const selectedRef = React.useRef<string | null>(selectedVehicleId);
  const onSelectRef = React.useRef<LiveVehicleLayerProps["onSelect"]>(onSelect);
  const rushHourRef = React.useRef(rushHour);
  const pausedTotal = React.useRef(0);
  const pauseStartedAt = React.useRef<number | null>(null);

  const routesById = React.useMemo(() => {
    const index = new Map<string, LiveRoute>();
    for (const route of snapshot.routes) index.set(route.id, route);
    return index;
  }, [snapshot]);

  React.useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  React.useEffect(() => {
    selectedRef.current = selectedVehicleId;
  }, [selectedVehicleId]);

  /** Simulated clock: frozen while paused, and free of catch-up jumps on resume. */
  const simNow = React.useCallback(() => {
    const now = Date.now();
    const ongoing = pauseStartedAt.current === null ? 0 : now - pauseStartedAt.current;
    return now - pausedTotal.current - ongoing;
  }, []);

  React.useEffect(() => {
    if (paused) {
      pauseStartedAt.current = Date.now();
      return;
    }
    if (pauseStartedAt.current !== null) {
      pausedTotal.current += Date.now() - pauseStartedAt.current;
      pauseStartedAt.current = null;
    }
  }, [paused]);

  /** The cluster group lives for as long as the map does. */
  React.useEffect(() => {
    cluster.addTo(map);
    return () => {
      cluster.remove();
    };
  }, [cluster, map]);

  /**
   * Markers are created once per filtered fleet and then moved imperatively from
   * a `requestAnimationFrame` loop. Re-rendering React for every frame would be
   * far too expensive with a few hundred vehicles on screen, and the cluster
   * group keeps overlapping pins readable while zoomed out.
   */
  React.useEffect(() => {
    const store = entries.current;
    const seen = new Set<string>();

    for (const vehicle of vehicles) {
      seen.add(vehicle.id);

      const existing = store.get(vehicle.id);
      if (existing) {
        const previous = existing.projection;
        const anchor = simNow();
        existing.vehicle = previous
          ? {
              ...vehicle,
              offsetM: previous.distanceM,
              crowd: previous.crowd,
              occupancy: previous.occupancy,
              occupancyLabel: previous.occupancyLabel,
            }
          : vehicle;
        existing.plannedAtMs = anchor;
        existing.initialState = previous
          ? {
              isStoppedAtStop: previous.isStoppedAtStop,
              lastStopIndex: previous.lastStopIndex,
              dwellRemainingSec: previous.dwellRemainingSec,
              boardedPassengers: previous.boardedPassengers,
              alightedPassengers: previous.alightedPassengers,
            }
          : undefined;
        continue;
      }

      if (!corridors.has(corridorKey(vehicle.routeId, vehicle.direction))) continue;

      const marker = L.marker([0, 0], {
        icon: vehicleMarkerIcon(routeColor(vehicle.color)),
        keyboard: false,
        riseOnHover: true,
      });

      marker.bindTooltip(vehicleTooltipHtml(vehicle, routesById.get(vehicle.routeId)), {
        direction: "top",
        offset: [0, -12],
        className: "tj-veh-tooltip",
        opacity: 1,
      });
      marker.on("click", () => onSelectRef.current?.(vehicle.id));

      cluster.addLayer(marker);
      store.set(vehicle.id, {
        marker,
        plannedAtMs: simNow(),
        initialState: undefined,
        root: null,
        body: null,
        vehicle,
        projection: null,
      });
    }

    for (const [id, entry] of store) {
      if (seen.has(id)) continue;
      cluster.removeLayer(entry.marker);
      entry.marker.remove();
      store.delete(id);
      projectionsRef?.current?.delete(id);
    }
  }, [vehicles, corridors, cluster, routesById, simNow, projectionsRef]);

  React.useEffect(() => {
    if (rushHourRef.current !== rushHour) {
      const anchor = simNow();
      for (const entry of entries.current.values()) {
        const previous = entry.projection;
        if (!previous) continue;
        entry.vehicle = {
          ...entry.vehicle,
          offsetM: previous.distanceM,
          crowd: previous.crowd,
          occupancy: previous.occupancy,
          occupancyLabel: previous.occupancyLabel,
        };
        entry.plannedAtMs = anchor;
        entry.initialState = {
          isStoppedAtStop: previous.isStoppedAtStop,
          lastStopIndex: previous.lastStopIndex,
          dwellRemainingSec: previous.dwellRemainingSec,
          boardedPassengers: previous.boardedPassengers,
          alightedPassengers: previous.alightedPassengers,
        };
      }
      rushHourRef.current = rushHour;
    }

    let frame = 0;
    let lastPaint = 0;

    const paint = () => {
      frame = window.requestAnimationFrame(paint);
      if (document.hidden) return;

      // 15 fps is smooth for map pins and keeps hundreds of buses cheap. Bigger
      // fleets and zoomed-out views back off further so the cluster group is not
      // asked to re-bin a thousand markers every frame.
      const interval = paintInterval(map.getZoom(), entries.current.size);
      const stamp = performance.now();
      if (stamp - lastPaint < interval) return;
      lastPaint = stamp;

      const simTime = simNow();
      const published = projectionsRef?.current;

      for (const entry of entries.current.values()) {
        const corridor = corridors.get(
          corridorKey(entry.vehicle.routeId, entry.vehicle.direction),
        );
        if (!corridor) continue;

        const projection = projectVehicle(
          entry.vehicle,
          corridor.track,
          corridor.cumulativeStops,
          simTime,
          entry.plannedAtMs,
          { rushHour, initialState: entry.initialState },
        );

        entry.projection = projection;
        entry.marker.setLatLng([projection.lat, projection.lng]);
        published?.set(entry.vehicle.id, projection);

        const element = entry.marker.getElement();
        if (!element) continue;

        if (entry.root !== element || !entry.body) {
          entry.root = element;
          entry.body = element.querySelector<HTMLElement>(".tj-veh__body");
          element
            .querySelector<HTMLElement>(".tj-veh")
            ?.setAttribute(
              "data-selected",
              entry.vehicle.id === selectedRef.current ? "true" : "false",
            );
        }

        if (entry.body) {
          entry.body.style.transform = `rotate(${Math.round(projection.bearingDeg)}deg)`;
        }
      }
    };

    frame = window.requestAnimationFrame(paint);
    return () => window.cancelAnimationFrame(frame);
  }, [corridors, rushHour, simNow, projectionsRef]);

  /** Selected pin: ring + raised z-order, applied without recreating markers. */
  React.useEffect(() => {
    for (const entry of entries.current.values()) {
      const element = entry.marker.getElement();
      if (!element) continue;
      if (entry.root !== element) {
        entry.root = element;
        entry.body = element.querySelector<HTMLElement>(".tj-veh__body");
      }

      const pin = element.querySelector<HTMLElement>(".tj-veh");
      if (!pin) continue;
      const isSelected = entry.vehicle.id === selectedVehicleId;
      pin.setAttribute("data-selected", isSelected ? "true" : "false");
      entry.marker.setZIndexOffset(isSelected ? 1000 : 0);
    }
  }, [selectedVehicleId, vehicles]);

  /** Centre the map on the selected vehicle when the user asks for it. */
  React.useEffect(() => {
    if (!focusToken || !selectedVehicleId) return;

    const entry = entries.current.get(selectedVehicleId);
    if (!entry) return;

    const corridor = corridors.get(
      corridorKey(entry.vehicle.routeId, entry.vehicle.direction),
    );
    if (!corridor) return;

    const projection = projectVehicle(
      entry.vehicle,
      corridor.track,
      corridor.cumulativeStops,
      simNow(),
      entry.plannedAtMs,
      { rushHour, initialState: entry.initialState },
    );

    map.flyTo([projection.lat, projection.lng], Math.max(map.getZoom(), 15), {
      duration: 0.6,
    });
  }, [focusToken, selectedVehicleId, corridors, map, rushHour, simNow]);

  React.useEffect(
    () => () => {
      for (const entry of entries.current.values()) entry.marker.remove();
      entries.current.clear();
    },
    [],
  );

  return null;
}

export default LiveVehicleLayer;
