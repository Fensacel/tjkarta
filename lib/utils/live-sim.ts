/**
 * Deterministic simulation of bus movement along GTFS corridors.
 *
 * The GTFS feed is a static timetable: it carries no vehicle positions. To power
 * a demo "live" map, every vehicle is placed on its corridor with a stable
 * pseudo-random phase and a cruising speed, then projected forward from a fixed
 * epoch. Because the projection is pure maths, the server and every client
 * compute the same position for the same instant, so the map can animate smoothly
 * between polls without ever pretending to be real tracking data.
 */

import { haversineDistance, distanceToSegmentM } from "@/lib/utils/geo";

export interface LatLngPoint {
  lat: number;
  lng: number;
}

/** Fixed clock origin; keeps phase offsets identical across restarts. */
export const LIVE_EPOCH_MS = Date.UTC(2025, 0, 1, 0, 0, 0);

/** Corridor polyline with pre-computed cumulative distances. */
export interface CorridorTrack {
  points: LatLngPoint[];
  /** Cumulative distance in metres per point; `cum[0]` is always 0. */
  cum: number[];
  lengthM: number;
}

/** A vehicle position sampled from its corridor at a given instant. */
export interface VehicleProjection {
  lat: number;
  lng: number;
  /** Compass bearing in degrees (0 = north), used to rotate the map pin. */
  bearingDeg: number;
  /** Effective simulated speed; zero while the bus is dwelling at a stop. */
  speedMps: number;
  /** Distance travelled along the corridor, wrapped to `[0, lengthM)`. */
  distanceM: number;
  /** Index (into the corridor stop list) of the halte being approached. */
  nextStopIndex: number;
  /** Seconds until that halte at the planned speed, or null when unknown. */
  nextStopEtaSec: number | null;
  /** Metres still to travel before the vehicle reaches that halte. */
  nextStopAheadM: number;
  /** Whether the bus is currently dwelling at a halte. */
  isStoppedAtStop: boolean;
  /** Last stop visited during this projection window. */
  lastStopIndex: number | null;
  /** Simulated passengers after the last boarding/alighting exchange. */
  crowd: number;
  /** 0..1 load factor after the last boarding/alighting exchange. */
  occupancy: number;
  occupancyLabel: string;
  /** Seconds remaining in the current dwell, or zero while moving. */
  dwellRemainingSec: number;
  boardedPassengers: number;
  alightedPassengers: number;
}

/** FNV-1a: stable 32-bit hash so seeds survive across processes. */
export function hashSeed(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** mulberry32: tiny deterministic PRNG, same sequence on server and client. */
export function createRng(seed: number | string): () => number {
  let state = (typeof seed === "string" ? hashSeed(seed) : seed) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildTrack(points: LatLngPoint[]): CorridorTrack {
  const cum: number[] = [0];
  for (let index = 1; index < points.length; index += 1) {
    cum.push(cum[index - 1] + haversineDistance(points[index - 1], points[index]));
  }
  return { points, cum, lengthM: cum.length > 0 ? cum[cum.length - 1] : 0 };
}

/** Wrap any distance into `[0, lengthM)`. */
export function wrapDistance(distanceM: number, lengthM: number): number {
  if (lengthM <= 0) return 0;
  return ((distanceM % lengthM) + lengthM) % lengthM;
}

/** Initial bearing from `a` to `b`, degrees clockwise from north. */
export function bearingBetween(a: LatLngPoint, b: LatLngPoint): number {
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const deltaLng = ((b.lng - a.lng) * Math.PI) / 180;

  const y = Math.sin(deltaLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLng);
  return (Math.atan2(y, x) * 180) / Math.PI;
}

/**
 * Sample a point on the track. Interpolates linearly inside the segment that
 * contains `distanceM`, matching how the polyline is drawn on the map.
 */
export function locateOnTrack(
  track: CorridorTrack,
  distanceM: number,
): { lat: number; lng: number; bearingDeg: number; segmentIndex: number } {
  const { points, cum, lengthM } = track;
  if (points.length === 0) return { lat: 0, lng: 0, bearingDeg: 0, segmentIndex: 0 };
  if (points.length === 1 || lengthM <= 0) {
    return { lat: points[0].lat, lng: points[0].lng, bearingDeg: 0, segmentIndex: 0 };
  }

  const target = wrapDistance(distanceM, lengthM);

  let segmentIndex = 1;
  while (segmentIndex < cum.length - 1 && cum[segmentIndex] < target) segmentIndex += 1;

  const start = points[segmentIndex - 1];
  const end = points[segmentIndex];
  const segmentLength = cum[segmentIndex] - cum[segmentIndex - 1];
  const ratio = segmentLength > 0 ? (target - cum[segmentIndex - 1]) / segmentLength : 0;

  return {
    lat: start.lat + (end.lat - start.lat) * ratio,
    lng: start.lng + (end.lng - start.lng) * ratio,
    bearingDeg: bearingBetween(start, end),
    segmentIndex,
  };
}

/** Cumulative distance of every halte along the corridor, in feed order. */
export function stopDistances(points: LatLngPoint[]): number[] {
  return buildTrack(points).cum;
}

/**
 * Cumulative distance of each halte projected onto the corridor track.
 *
 * GTFS `shapes.txt` carries road geometry but no halte offsets, while the
 * on-board maths needs "distance travelled when reaching halte N". Every stop is
 * therefore snapped to its closest segment; the result is forced to be ascending
 * so `nextHalte` keeps working on curved and looping alignments.
 */
export function projectStopsOnTrack(track: CorridorTrack, stops: LatLngPoint[]): number[] {
  const { points, cum } = track;
  if (points.length < 2) return stops.map(() => 0);

  const distances: number[] = [];

  for (const stop of stops) {
    let bestAlong = 0;
    let bestDistance = Infinity;

    for (let index = 1; index < points.length; index += 1) {
      const { distanceM, t } = distanceToSegmentM(stop, points[index - 1], points[index]);
      // Ties keep the earliest segment: a loop passes the same spot twice, and
      // the halte belongs to the first pass rather than the return leg.
      if (distanceM < bestDistance - 1) {
        bestDistance = distanceM;
        bestAlong = cum[index - 1] + (cum[index] - cum[index - 1]) * t;
      }
    }

    const previous = distances.length > 0 ? distances[distances.length - 1] : 0;
    distances.push(bestAlong < previous ? previous : bestAlong);
  }

  return distances;
}

/** The next halte ahead of `distanceM`, plus the simulated time to reach it. */
export function nextHalte(
  cumulativeStops: number[],
  distanceM: number,
  speedMps: number,
  lengthM: number,
): { index: number; etaSec: number | null; aheadM: number } {
  if (cumulativeStops.length === 0) return { index: 0, etaSec: null, aheadM: 0 };

  const target = wrapDistance(distanceM, lengthM);
  let index = cumulativeStops.findIndex((value) => value > target + 1);
  if (index === -1) index = cumulativeStops.length - 1;

  const aheadM = Math.max(0, cumulativeStops[index] - target);
  return {
    index,
    etaSec: speedMps > 0.5 ? aheadM / speedMps : null,
    aheadM,
  };
}

/** Vehicle fields the projection needs; mirrors the `LiveVehicle` wire shape. */
export interface ProjectableVehicle {
  id?: string;
  offsetM: number;
  speedMps: number;
  occupancy?: number;
  crowd?: number;
  capacity?: number;
}

export interface ProjectVehicleOptions {
  rushHour?: boolean;
  initialState?: Pick<
    VehicleProjection,
    | "isStoppedAtStop"
    | "lastStopIndex"
    | "dwellRemainingSec"
    | "boardedPassengers"
    | "alightedPassengers"
  >;
}

/**
 * Project a planned vehicle forward from `plannedAtMs` to `nowMs`. Server and
 * client both call this, so their positions agree exactly.
 */
export function projectVehicle(
  vehicle: ProjectableVehicle,
  track: CorridorTrack,
  cumulativeStops: number[],
  nowMs: number,
  plannedAtMs: number,
  options: ProjectVehicleOptions = {},
): VehicleProjection {
  const rushHour = options.rushHour ?? false;
  const elapsedSec = Math.max(0, (nowMs - plannedAtMs) / 1000);
  const plannedSpeedMps = Math.max(0, vehicle.speedMps * (rushHour ? 0.72 : 1));
  const capacity = Math.max(0, Math.round(vehicle.capacity ?? 0));
  let crowd = Math.min(capacity, Math.max(0, Math.round(vehicle.crowd ?? 0)));
  let distanceM = wrapDistance(vehicle.offsetM, track.lengthM);
  let remainingSec = elapsedSec;
  let isStoppedAtStop = options.initialState?.isStoppedAtStop ?? false;
  let lastStopIndex = options.initialState?.lastStopIndex ?? null;
  let dwellRemainingSec = options.initialState?.dwellRemainingSec ?? 0;
  let boardedPassengers = options.initialState?.boardedPassengers ?? 0;
  let alightedPassengers = options.initialState?.alightedPassengers ?? 0;

  if (isStoppedAtStop) {
    if (remainingSec < dwellRemainingSec) {
      dwellRemainingSec -= remainingSec;
      remainingSec = 0;
    } else {
      remainingSec -= dwellRemainingSec;
      dwellRemainingSec = 0;
      isStoppedAtStop = false;
    }
  }

  if (
    !isStoppedAtStop &&
    remainingSec > 0 &&
    track.lengthM > 0 &&
    plannedSpeedMps > 0 &&
    cumulativeStops.length > 0
  ) {
    let stopVisit = 0;
    let guard = 0;
    const maxStops = Math.ceil(remainingSec * 4) + cumulativeStops.length * 2 + 1;

    while (remainingSec > 0 && guard < maxStops) {
      let nextStopIndex = -1;
      let distanceToStop = Infinity;

      for (let index = 0; index < cumulativeStops.length; index += 1) {
        let aheadM = wrapDistance(cumulativeStops[index] - distanceM, track.lengthM);
        if (aheadM < 1) aheadM += track.lengthM;
        if (aheadM < distanceToStop) {
          distanceToStop = aheadM;
          nextStopIndex = index;
        }
      }

      if (nextStopIndex < 0 || !Number.isFinite(distanceToStop)) break;

      const travelSec = distanceToStop / plannedSpeedMps;
      if (remainingSec < travelSec) {
        distanceM = wrapDistance(distanceM + plannedSpeedMps * remainingSec, track.lengthM);
        remainingSec = 0;
        break;
      }

      distanceM = wrapDistance(distanceM + distanceToStop, track.lengthM);
      remainingSec -= travelSec;

      const rng = createRng(`${vehicle.id ?? "vehicle"}|${nextStopIndex}|${stopVisit}`);
      const alightingRate = rushHour ? 0.18 + rng() * 0.22 : 0.1 + rng() * 0.18;
      alightedPassengers = Math.min(crowd, Math.round(crowd * alightingRate));
      const remainingCrowd = crowd - alightedPassengers;
      const targetBoarding = rushHour
        ? Math.round(capacity * (0.08 + rng() * 0.14))
        : 2 + Math.floor(rng() * 7);
      boardedPassengers = Math.min(Math.max(0, capacity - remainingCrowd), targetBoarding);
      crowd = remainingCrowd + boardedPassengers;
      lastStopIndex = nextStopIndex;
      stopVisit += 1;
      guard += 1;

      const dwellSec = Math.min(
        rushHour ? 22 : 14,
        (rushHour ? 5 : 3) + boardedPassengers * 0.45 + alightedPassengers * 0.3,
      );
      if (remainingSec < dwellSec) {
        isStoppedAtStop = true;
        dwellRemainingSec = dwellSec - remainingSec;
        remainingSec = 0;
        break;
      }
      remainingSec -= dwellSec;
    }

    if (remainingSec > 0 && !isStoppedAtStop) {
      distanceM = wrapDistance(distanceM + plannedSpeedMps * remainingSec, track.lengthM);
    }
  } else if (!isStoppedAtStop && remainingSec > 0 && track.lengthM > 0) {
    distanceM = wrapDistance(distanceM + plannedSpeedMps * remainingSec, track.lengthM);
  }

  const located = locateOnTrack(track, distanceM);
  const halte = nextHalte(cumulativeStops, distanceM, plannedSpeedMps, track.lengthM);
  const occupancy =
    capacity > 0 ? crowd / capacity : Math.max(0, Math.min(1, vehicle.occupancy ?? 0));

  return {
    lat: located.lat,
    lng: located.lng,
    bearingDeg: located.bearingDeg,
    speedMps: isStoppedAtStop ? 0 : plannedSpeedMps,
    distanceM,
    nextStopIndex: halte.index,
    nextStopEtaSec:
      isStoppedAtStop && halte.etaSec !== null
        ? dwellRemainingSec + halte.etaSec
        : halte.etaSec,
    nextStopAheadM: halte.aheadM,
    isStoppedAtStop,
    lastStopIndex,
    crowd,
    occupancy,
    occupancyLabel: occupancyLabel(occupancy),
    dwellRemainingSec,
    boardedPassengers,
    alightedPassengers,
  };
}

/* ------------------------------------------------------------------ */
/* Planning                                                            */
/* ------------------------------------------------------------------ */

/** Nominal cruising speed (km/h) per service family. */
const SERVICE_SPEED_KPH: Record<string, number> = {
  BRT: 24,
  "Angkutan Umum Integrasi": 22,
  Mikrotrans: 18,
  Transjabodetabek: 32,
  Rusun: 19,
  Royaltrans: 33,
  "Bus Wisata": 21,
};

const DEFAULT_SPEED_KPH = 21;

/** Bus class capacity used for the simulated load factor. */
const BUS_CAPACITY: Record<string, number> = {
  BRT: 85,
  "Angkutan Umum Integrasi": 70,
  Mikrotrans: 22,
  Transjabodetabek: 60,
  Rusun: 30,
  Royaltrans: 45,
  "Bus Wisata": 40,
};

const DEFAULT_CAPACITY = 60;

export function occupancyLabel(occupancy: number): string {
  if (occupancy >= 0.75) return "Padat";
  if (occupancy >= 0.45) return "Sedang";
  return "Renggang";
}

export interface PlannedVehicle {
  /** Metres per second. */
  speedMps: number;
  /** Distance already travelled along the corridor at the plan instant. */
  offsetM: number;
  occupancy: number;
  crowd: number;
  capacity: number;
  occupancyLabel: string;
  /** 1-based unit number, used to build the plate. */
  unit: number;
}

export interface PlanCorridorInput {
  /** Stable seed source, e.g. `"1W|ke"`. */
  seed: string;
  service: string;
  lengthM: number;
  /** Epoch ms the offsets are resolved for. */
  generatedAt: number;
  /** Preferred spacing between buses, in metres. */
  spacingM?: number;
}

/**
 * Spread a handful of buses along a corridor with evenly spaced phases plus a
 * little jitter, then advance every phase from the fixed epoch so the fleet is
 * already "in motion" the moment the app loads.
 */
export function planCorridorVehicles({
  seed,
  service,
  lengthM,
  generatedAt,
  spacingM = 2600,
}: PlanCorridorInput): PlannedVehicle[] {
  if (lengthM <= 0) return [];

  const rng = createRng(seed);
  const count = Math.max(1, Math.min(6, Math.round(lengthM / spacingM)));
  const baseSpeedKph = SERVICE_SPEED_KPH[service] ?? DEFAULT_SPEED_KPH;
  const capacity = BUS_CAPACITY[service] ?? DEFAULT_CAPACITY;
  const elapsedSec = Math.max(0, (generatedAt - LIVE_EPOCH_MS) / 1000);

  const planned: PlannedVehicle[] = [];

  for (let unit = 1; unit <= count; unit += 1) {
    const phase = (unit - 1) / count;
    const jitter = rng() * 900;
    const speedMps = (baseSpeedKph * (0.85 + rng() * 0.3)) / 3.6;
    const startOffset = phase * lengthM + jitter;

    const occupancy = 0.15 + rng() * 0.8;
    const crowd = Math.round(occupancy * capacity);

    planned.push({
      speedMps,
      offsetM: wrapDistance(startOffset + speedMps * elapsedSec, lengthM),
      occupancy,
      crowd,
      capacity,
      occupancyLabel: occupancyLabel(occupancy),
      unit,
    });
  }

  return planned;
}

