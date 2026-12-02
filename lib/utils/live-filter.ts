import type { LiveDirection, LiveRoute, LiveSnapshot, LiveVehicle } from "@/types/transjakarta";
import type { Tone } from "@/lib/utils/ops-labels";

/**
 * Client side filtering for the fleet dashboard. Everything derives from fields
 * that the simulated snapshot already carries (corridor, direction, occupancy,
 * speed), so no status is invented for the UI.
 *
 * Empty sets mean "no restriction": all corridors, all load levels, all
 * directions. A non empty corridor set hides every other corridor on the map.
 */
export interface LiveFilters {
  /** Free text over corridor number/name, service family or fleet plate. */
  query: string;
  /** Corridor (route) ids explicitly selected by the user. */
  routeIds: Set<string>;
  /** `Renggang` | `Sedang` | `Padat`; empty shows every load level. */
  occupancy: Set<string>;
  directions: Set<LiveDirection>;
}

export function createLiveFilters(): LiveFilters {
  return { query: "", routeIds: new Set(), occupancy: new Set(), directions: new Set() };
}

/** Load levels in severity order, matching `occupancyLabel` in the payload. */
export const OCCUPANCY_LEVELS = ["Renggang", "Sedang", "Padat"] as const;

export function occupancyTone(label: string): Tone {
  if (label === "Padat") return "default";
  if (label === "Sedang") return "warning";
  if (label === "Renggang") return "success";
  return "muted";
}

export function directionLabel(direction: LiveDirection): string {
  return direction === "ke" ? "Berangkat" : "Kembali";
}

export function normalizeQuery(value: string): string {
  return value.trim().toLowerCase();
}

function routeMatchesQuery(route: LiveRoute, needle: string): boolean {
  return (
    route.shortName.toLowerCase().includes(needle) ||
    route.longName.toLowerCase().includes(needle) ||
    route.service.toLowerCase().includes(needle)
  );
}

function vehicleMatchesQuery(vehicle: LiveVehicle, needle: string): boolean {
  return (
    vehicle.plate.toLowerCase().includes(needle) ||
    vehicle.shortName.toLowerCase().includes(needle)
  );
}

export interface LiveFilterResult {
  /** Normalised search text. */
  needle: string;
  /** Vehicles passing corridor + status + search filters. */
  vehicles: LiveVehicle[];
  /** Corridors allowed by the corridor filter, richest visible fleet first. */
  routes: LiveRoute[];
  /** Visible fleet size per corridor id. */
  countByRoute: Map<string, number>;
  /** Corridors currently hidden by the corridor filter. */
  excludedRoutes: number;
  /** Corridors left out because they run no matching vehicle. */
  emptyRoutes: number;
}

/**
 * One pass over the snapshot. `routeIds` hides corridors, the status sets narrow
 * the fleet, and the search box narrows the corridor list and the vehicle list
 * without hiding map geometry.
 */
export function applyLiveFilters(
  snapshot: LiveSnapshot,
  filters: LiveFilters,
): LiveFilterResult {
  const needle = normalizeQuery(filters.query);

  // Vehicles matched by the search box, used to surface a corridor when the
  // user searched for a fleet plate instead of a corridor number.
  const plateRouteIds = new Set<string>();
  if (needle) {
    for (const vehicle of snapshot.vehicles) {
      if (vehicleMatchesQuery(vehicle, needle)) plateRouteIds.add(vehicle.routeId);
    }
  }

  const queryRouteIds = needle
    ? new Set(
        snapshot.routes
          .filter((route) => routeMatchesQuery(route, needle) || plateRouteIds.has(route.id))
          .map((route) => route.id),
      )
    : null;

  const vehicles: LiveVehicle[] = [];
  const countByRoute = new Map<string, number>();

  for (const vehicle of snapshot.vehicles) {
    if (filters.routeIds.size > 0 && !filters.routeIds.has(vehicle.routeId)) continue;
    if (filters.occupancy.size > 0 && !filters.occupancy.has(vehicle.occupancyLabel)) continue;
    if (filters.directions.size > 0 && !filters.directions.has(vehicle.direction)) continue;
    if (queryRouteIds && !queryRouteIds.has(vehicle.routeId)) continue;

    vehicles.push(vehicle);
    countByRoute.set(vehicle.routeId, (countByRoute.get(vehicle.routeId) ?? 0) + 1);
  }

  let excludedRoutes = 0;
  let emptyRoutes = 0;
  const routes: LiveRoute[] = [];

  for (const route of snapshot.routes) {
    if (filters.routeIds.size > 0 && !filters.routeIds.has(route.id)) {
      excludedRoutes += 1;
      continue;
    }
    if (queryRouteIds && !queryRouteIds.has(route.id)) continue;
    if ((countByRoute.get(route.id) ?? 0) === 0) {
      emptyRoutes += 1;
      continue;
    }
    routes.push(route);
  }

  routes.sort(
    (a, b) =>
      (countByRoute.get(b.id) ?? 0) - (countByRoute.get(a.id) ?? 0) ||
      a.shortName.localeCompare(b.shortName),
  );

  return { needle, vehicles, routes, countByRoute, excludedRoutes, emptyRoutes };
}

export interface FleetSummary {
  /** Vehicles currently drawn on the map. */
  total: number;
  /** Distinct corridors among those vehicles. */
  corridors: number;
  /** Mean planned speed in km/h of the visible fleet, or null when empty. */
  avgSpeedKph: number | null;
  /** Mean load factor 0..1 of the visible fleet, or null when empty. */
  avgOccupancy: number | null;
  /** Vehicles whose load level is `Padat`. */
  crowded: number;
}

export function summariseFleet(vehicles: LiveVehicle[]): FleetSummary {
  if (vehicles.length === 0) {
    return { total: 0, corridors: 0, avgSpeedKph: null, avgOccupancy: null, crowded: 0 };
  }

  const corridors = new Set<string>();
  let speed = 0;
  let occupancy = 0;
  let crowded = 0;

  for (const vehicle of vehicles) {
    corridors.add(vehicle.routeId);
    speed += vehicle.speedMps;
    occupancy += vehicle.occupancy;
    if (vehicle.occupancyLabel === "Padat") crowded += 1;
  }

  return {
    total: vehicles.length,
    corridors: corridors.size,
    avgSpeedKph: (speed / vehicles.length) * 3.6,
    avgOccupancy: occupancy / vehicles.length,
    crowded,
  };
}

/** Load levels that actually occur in the current snapshot, severity ordered. */
export function occupancyLevelsInUse(vehicles: LiveVehicle[]): string[] {
  const present = new Set(vehicles.map((vehicle) => vehicle.occupancyLabel));
  return OCCUPANCY_LEVELS.filter((level) => present.has(level));
}

/** Directions that actually occur in the current snapshot. */
export function directionsInUse(vehicles: LiveVehicle[]): LiveDirection[] {
  const present = new Set(vehicles.map((vehicle) => vehicle.direction));
  return (["ke", "kembali"] as LiveDirection[]).filter((direction) => present.has(direction));
}
