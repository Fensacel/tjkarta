import type { RouteStop, StopSummary } from "@/types/transjakarta";

export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_M = 6_371_000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Great-circle distance in metres. Matches the haversine implementation the API
 * uses for its `distance_m` field, so client side sorting stays consistent.
 */
export function haversineDistance(a: LatLng, b: LatLng): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Sort any coordinate-bearing list by proximity to an origin. */
export function sortByDistance<T extends LatLng>(items: T[], origin: LatLng): T[] {
  return [...items].sort(
    (a, b) => haversineDistance(origin, a) - haversineDistance(origin, b),
  );
}

/** Compute a `[[south, west], [north, east]]` Leaflet bounds tuple. */
export function latLngBounds(
  points: LatLng[],
): [[number, number], [number, number]] | null {
  if (points.length === 0) return null;

  let minLat = points[0].lat;
  let maxLat = points[0].lat;
  let minLng = points[0].lng;
  let maxLng = points[0].lng;

  for (const point of points) {
    minLat = Math.min(minLat, point.lat);
    maxLat = Math.max(maxLat, point.lat);
    minLng = Math.min(minLng, point.lng);
    maxLng = Math.max(maxLng, point.lng);
  }

  return [
    [minLat, minLng],
    [maxLat, maxLng],
  ];
}

/** Jakarta city centre, used as the default map view. */
export const JAKARTA_CENTER: LatLng = { lat: -6.1754, lng: 106.8272 };

/** Ready to use `[lat, lng]` tuple for Leaflet. */
export function toTuple(point: LatLng): [number, number] {
  return [point.lat, point.lng];
}

/** Local planar helpers: metres per degree around the given latitude. */
const METRES_PER_DEG_LAT = 110_540;
const METRES_PER_DEG_LNG_AT_EQUATOR = 111_320;

interface PlanarPoint {
  x: number;
  y: number;
}

function toPlanar(point: LatLng, cosLat: number): PlanarPoint {
  return { x: point.lng * METRES_PER_DEG_LNG_AT_EQUATOR * cosLat, y: point.lat * METRES_PER_DEG_LAT };
}

/**
 * Perpendicular distance from `point` to the segment `a`–`b` in metres, plus how
 * far along the segment the closest spot sits (`0..1`). Used to snap halte onto
 * road geometry and to simplify polylines.
 */
export function distanceToSegmentM(
  point: LatLng,
  a: LatLng,
  b: LatLng,
): { distanceM: number; t: number } {
  const cosLat = Math.cos((toRadians(point.lat) + toRadians(a.lat)) / 2);
  const p = toPlanar(point, cosLat);
  const start = toPlanar(a, cosLat);
  const end = toPlanar(b, cosLat);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared === 0) {
    return { distanceM: Math.hypot(p.x - start.x, p.y - start.y), t: 0 };
  }

  const raw = ((p.x - start.x) * dx + (p.y - start.y) * dy) / lengthSquared;
  const t = Math.max(0, Math.min(1, raw));
  return {
    distanceM: Math.hypot(p.x - (start.x + t * dx), p.y - (start.y + t * dy)),
    t,
  };
}

/**
 * Douglas-Peucker simplification in metres. GTFS shapes carry a point every few
 * metres; the map only needs the corners, so the wire payload stays small.
 */
export function simplifyPath(points: LatLng[], toleranceM: number): LatLng[] {
  if (points.length < 3 || toleranceM <= 0) return [...points];

  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack: [number, number][] = [[0, points.length - 1]];

  while (stack.length > 0) {
    const [first, last] = stack.pop() as [number, number];
    let worst = -1;
    let worstIndex = -1;

    for (let index = first + 1; index < last; index += 1) {
      const distance = distanceToSegmentM(points[index], points[first], points[last]).distanceM;
      if (distance > worst) {
        worst = distance;
        worstIndex = index;
      }
    }

    if (worst > toleranceM && worstIndex > 0) {
      keep[worstIndex] = true;
      stack.push([first, worstIndex], [worstIndex, last]);
    }
  }

  return points.filter((_, index) => keep[index]);
}

/** Round coordinates so the JSON payload stays compact (~1 m precision). */
export function roundPath(points: LatLng[], decimals = 5): LatLng[] {
  const factor = 10 ** decimals;
  return points.map((point) => ({
    lat: Math.round(point.lat * factor) / factor,
    lng: Math.round(point.lng * factor) / factor,
  }));
}

/** Type guard for a usable coordinate payload. */
export function hasCoordinates<T extends { lat: unknown; lng: unknown }>(
  value: T,
): value is T & { lat: number; lng: number } {
  return (
    typeof value.lat === "number" &&
    typeof value.lng === "number" &&
    Number.isFinite(value.lat) &&
    Number.isFinite(value.lng)
  );
}

/** Narrow helper used by the map layer components. */
export function isPlottableStop(
  stop: StopSummary | RouteStop,
): stop is StopSummary | RouteStop {
  return hasCoordinates(stop);
}

/** Spread overlapping coordinates slightly so clustered pins remain reachable. */
export function jitterOverlaps<T extends LatLng>(points: T[]): T[] {
  const seen = new Map<string, number>();
  const epsilon = 0.00008;

  return points.map((point) => {
    const key = `${point.lat.toFixed(4)}:${point.lng.toFixed(4)}`;
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);

    if (count === 0) return point;

    const angle = (count * Math.PI) / 3;
    return {
      ...point,
      lat: point.lat + Math.cos(angle) * epsilon,
      lng: point.lng + Math.sin(angle) * epsilon,
    };
  });
}
