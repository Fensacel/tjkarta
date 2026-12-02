import { loadGtfs } from "@/lib/services/gtfs";
import { buildTrack, planCorridorVehicles, type CorridorTrack } from "@/lib/utils/live-sim";
import { toTuple, type LatLng } from "@/lib/utils/geo";
import type { Attribution, LiveCorridor, LiveRoute, LiveSnapshot, RouteStop } from "@/types/transjakarta";

/** Allowed service families for the simulated fleet, plus the "all" escape hatch. */
export const LIVE_ALL_SERVICES = "Semua";

/** Keeps the payload small enough to poll: major corridors first. */
export const LIVE_DEFAULT_LIMIT = 40;
export const LIVE_MAX_LIMIT = 120;

export interface LiveSnapshotOptions {
  /** Service family (`BRT`, `Mikrotrans`, ...) or `Semua`. */
  service?: string;
  /** Maximum number of routes included, ordered by halte count. */
  limit?: number;
}

export interface LiveSnapshotResult {
  snapshot: LiveSnapshot;
  attribution: Attribution;
}

/** A corridor plus the track both the drawn line and the buses follow. */
interface BuiltCorridor {
  corridor: LiveCorridor;
  track: CorridorTrack;
}

/**
 * Build one direction of a corridor.
 *
 * When the feed ships a shape for this direction, that shape is the reference:
 * the line is drawn on it and the buses are simulated along it. Halte without a
 * shape fall back to the straight stop-to-stop chords.
 */
function buildCorridor(
  direction: LiveCorridor["direction"],
  stops: RouteStop[],
  geometry: LatLng[] | null,
): BuiltCorridor | null {
  const ordered = [...stops].sort((a, b) => a.stop_sequence - b.stop_sequence);
  if (ordered.length < 2) return null;

  const path = geometry && geometry.length >= 2 ? geometry : ordered.map((stop) => ({
    lat: stop.lat,
    lng: stop.lng,
  }));
  const track = buildTrack(path);

  return {
    corridor: {
      direction,
      stops: ordered.map((stop) => ({
        id: stop.stop_id,
        name: stop.name,
        lat: stop.lat,
        lng: stop.lng,
      })),
      geometry: geometry && geometry.length >= 2 ? path.map(toTuple) : null,
      lengthM: Math.round(track.lengthM),
    },
    track,
  };
}

/**
 * Build a deterministic "live" snapshot from the static GTFS feed.
 *
 * Offsets are planned for the current instant and every consumer can project the
 * same vehicles forward with `projectVehicle`, so the position is a pure function
 * of the clock. The data is a demonstration only: the feed has no GPS positions.
 */
export async function getLiveSnapshot({
  service,
  limit = LIVE_DEFAULT_LIMIT,
}: LiveSnapshotOptions = {}): Promise<LiveSnapshotResult> {
  const data = await loadGtfs();
  const generatedAt = Date.now();
  const requested = service?.trim();
  const matchesAll = !requested || requested === LIVE_ALL_SERVICES;

  const matching = data.routes.filter(
    (route) => matchesAll || route.description === requested,
  );
  const selected = [...matching]
    .sort((a, b) => b.jumlah_halte - a.jumlah_halte || a.short_name.localeCompare(b.short_name))
    .slice(0, Math.max(1, Math.min(limit, LIVE_MAX_LIMIT)));

  const routes: LiveRoute[] = [];
  const vehicles: LiveSnapshot["vehicles"] = [];
  let corridorCount = 0;

  for (const route of selected) {
    const pattern = data.routePatterns.get(route.id);
    if (!pattern) continue;

    const built: BuiltCorridor[] = [];
    const ke = buildCorridor("ke", pattern.ke, data.routeGeometry.get(`${route.id}|ke`) ?? null);
    if (ke) built.push(ke);
    const kembali = buildCorridor(
      "kembali",
      pattern.kembali,
      data.routeGeometry.get(`${route.id}|kembali`) ?? null,
    );
    if (kembali) built.push(kembali);

    if (built.length === 0) continue;
    corridorCount += built.length;

    const corridors = built.map((entry) => entry.corridor);
    let routeVehicles = 0;

    for (const { corridor, track } of built) {
      const planned = planCorridorVehicles({
        seed: `${route.id}|${corridor.direction}`,
        service: route.description,
        lengthM: track.lengthM,
        generatedAt,
      });

      for (const vehicle of planned) {
        routeVehicles += 1;
        vehicles.push({
          id: `${route.id}|${corridor.direction}|${vehicle.unit}`,
          routeId: route.id,
          shortName: route.short_name,
          service: route.description,
          color: route.color,
          direction: corridor.direction,
          plate: `TJ ${route.short_name}-${String(vehicle.unit).padStart(2, "0")}`,
          offsetM: vehicle.offsetM,
          speedMps: vehicle.speedMps,
          occupancy: Number(vehicle.occupancy.toFixed(3)),
          crowd: vehicle.crowd,
          capacity: vehicle.capacity,
          occupancyLabel: vehicle.occupancyLabel,
        });
      }
    }

    routes.push({
      id: route.id,
      shortName: route.short_name,
      longName: route.long_name,
      service: route.description,
      color: route.color,
      textColor: route.text_color,
      corridors,
      vehicleCount: routeVehicles,
    });
  }

  return {
    snapshot: {
      generatedAt,
      service: matchesAll ? LIVE_ALL_SERVICES : (requested as string),
      routes,
      vehicles,
      scope: {
        routes: routes.length,
        corridors: corridorCount,
        vehicles: vehicles.length,
        matchedRoutes: matching.length,
      },
    },
    attribution: data.attribution,
  };
}
