/**
 * Static GTFS loader.
 *
 * Reads the PT Transportasi Jakarta GTFS feed shipped in `file_gtfs/` and
 * derives the in-memory structures the app needs. This replaces the previous
 * remote API Indonesia fetch: no API key and no network call are required.
 *
 * Server-only (uses `node:fs`); never import this from a client component.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { roundPath, simplifyPath, distanceToSegmentM, haversineDistance, type LatLng } from "@/lib/utils/geo";
import type {
  Attribution,
  Fare,
  RouteFrequency,
  RouteStop,
  RouteSummary,
  ScheduleHeadway,
  StopRouteRef,
  StopSummary,
} from "@/types/transjakarta";

/** Attribution shown wherever GTFS-derived data is rendered. */
export const GTFS_ATTRIBUTION: Attribution = {
  source: "PT Transportasi Jakarta (GTFS)",
  license: "CC BY 4.0",
  license_url: "https://creativecommons.org/licenses/by/4.0/",
  source_url: "https://transjakarta.co.id",
  attribution_page: "https://transjakarta.co.id",
  notice:
    "Data GTFS statis dibaca langsung dari berkas feed; tidak ada posisi bus maupun waktu tempuh real-time.",
};

/** Resolve the folder that ships the static feed, relative to the project root. */
const GTFS_DIR = path.join(process.cwd(), "file_gtfs");

/**
 * Douglas-Peucker tolerance applied to `shapes.txt`. The raw feed stores a point
 * every few metres; 8 m keeps the drawn corridor on the correct road while
 * trimming the payload a live poll has to carry.
 */
const SHAPE_SIMPLIFY_M = 8;

type CsvRow = Record<string, string>;

/** Minimal RFC 4180 CSV parser: tolerates quoted fields, CRLF and blank lines. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((cells) => !(cells.length === 1 && cells[0] === ""));
}

/** Turn raw CSV rows into objects keyed by the header row. */
function toRecords(rows: string[][]): CsvRow[] {
  const [header, ...body] = rows;
  if (!header) return [];

  return body.map((cells) => {
    const record: CsvRow = {};
    header.forEach((key, index) => {
      record[key] = cells[index] ?? "";
    });
    return record;
  });
}

/** Parse a GTFS numeric field, falling back when empty or malformed. */
function num(value: string | undefined, fallback = 0): number {
  if (value === undefined || value.trim() === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Parse a GTFS numeric field that may legitimately be empty (nullable). */
function numOrNull(value: string | undefined): number | null {
  if (value === undefined || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

async function readTable(file: string): Promise<CsvRow[]> {
  const text = await readFile(path.join(GTFS_DIR, file), "utf8");
  return toRecords(parseCsv(text));
}

/** Everything the service layer derives from the raw feed, computed once. */
export interface GtfsData {
  attribution: Attribution;
  /** Routes sorted for stable listing, each carrying its unique stop count. */
  routes: RouteSummary[];
  routeById: Map<string, RouteSummary>;
  /** Canonical stop pattern per route and direction ("ke"/"kembali"). */
  routePatterns: Map<string, { ke: RouteStop[]; kembali: RouteStop[] }>;
  /**
   * Road-aligned corridor geometry from `shapes.txt`, simplified and keyed by
   * `routeId|ke` / `routeId|kembali`. Routes without a usable shape are absent,
   * so callers fall back to the straight stop-to-stop approximation.
   */
  routeGeometry: Map<string, LatLng[]>;
  /** Resolved GTFS fares that apply to each route. */
  routeFares: Map<string, Fare[]>;
  routeFrekuensi: Map<string, RouteFrequency[]>;
  fares: Fare[];
  /** Stops sorted by name for stable listing. */
  stops: StopSummary[];
  stopById: Map<string, StopSummary>;
  /** Routes serving each stop, one entry per direction. */
  stopRoutes: Map<string, StopRouteRef[]>;
  schedules: ScheduleHeadway[];
}

/** Pick the trip with the most stops as the representative pattern for a direction. */
function pickRepresentativeTrip(
  tripIds: string[] | undefined,
  tripStops: Map<string, { stop_id: string; stop_sequence: number }[]>,
): string | null {
  if (!tripIds || tripIds.length === 0) return null;

  let bestTripId: string | null = null;
  let bestCount = -1;
  for (const tripId of tripIds) {
    const count = tripStops.get(tripId)?.length ?? 0;
    if (count > bestCount || (count === bestCount && bestTripId !== null && tripId < bestTripId)) {
      bestTripId = tripId;
      bestCount = count;
    }
  }

  return bestCount > 0 ? bestTripId : null;
}

function buildPattern(
  bestTripId: string | null,
  tripStops: Map<string, { stop_id: string; stop_sequence: number }[]>,
  stopById: Map<string, StopSummary>,
): RouteStop[] {
  if (!bestTripId) return [];

  const pattern: RouteStop[] = [];
  for (const row of tripStops.get(bestTripId) ?? []) {
    const stop = stopById.get(row.stop_id);
    if (!stop) continue;
    pattern.push({
      stop_id: stop.id,
      name: stop.name,
      lat: stop.lat,
      lng: stop.lng,
      stop_sequence: row.stop_sequence,
    });
  }
  return pattern;
}

/** Shortest distance in metres from a point to a polyline. */
function distanceToPath(path: LatLng[], point: LatLng): number {
  let best = Number.POSITIVE_INFINITY;
  for (let index = 1; index < path.length; index += 1) {
    const distance = distanceToSegmentM(point, path[index - 1], path[index]).distanceM;
    if (distance < best) best = distance;
  }
  return best;
}

/**
 * Where a point sits on a path: the segment index and how far along it lies.
 *
 * A closed shape (or one that runs out and back) passes the same spot twice, so
 * the tie-break keeps the *earliest* segment: a terminal halte must not be
 * snapped to the far end of the loop. Only a clear improvement in distance wins.
 */
function projectOnPath(path: LatLng[], point: LatLng): { index: number; t: number } | null {
  if (path.length < 2) return null;

  let bestIndex = -1;
  let bestT = 0;
  let best = Number.POSITIVE_INFINITY;
  for (let index = 1; index < path.length; index += 1) {
    const { distanceM, t } = distanceToSegmentM(point, path[index - 1], path[index]);
    if (distanceM < best - 1) {
      best = distanceM;
      bestIndex = index;
      bestT = t;
    }
  }

  return bestIndex < 0 ? null : { index: bestIndex, t: bestT };
}

function interpolate(a: LatLng, b: LatLng, t: number): LatLng {
  return { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t };
}

/** Total length of a polyline in metres. */
function pathLength(path: LatLng[]): number {
  let total = 0;
  for (let index = 1; index < path.length; index += 1) {
    total += haversineDistance(path[index - 1], path[index]);
  }
  return total;
}

/**
 * A halte may sit this far off the drawn line before a trim is considered
 * unsafe. Self-overlapping shapes (out-and-back, one-way loops) can project a
 * terminal onto the wrong leg, which would cut a section the route still runs.
 */
const TRIM_STOP_TOLERANCE_M = 150;

/** Ends closer than this make a shape a closed loop rather than an open path. */
const CLOSED_LOOP_TOLERANCE_M = 150;

/**
 * Rotate a closed shape so it starts at the first halte of the pattern.
 *
 * A loop begins and ends on the same spot, so the terminal halte could be
 * snapped to either end of the line. Rotating puts the seam at the halte, which
 * keeps the drawn line and the halte distances in travel order.
 */
function rotateClosedPathToStops(path: LatLng[], stops: RouteStop[]): LatLng[] {
  if (path.length < 3 || stops.length === 0) return path;
  if (haversineDistance(path[0], path[path.length - 1]) > CLOSED_LOOP_TOLERANCE_M) return path;

  const cut = projectOnPath(path, { lat: stops[0].lat, lng: stops[0].lng });
  if (!cut || cut.index <= 1) return path;

  const seam = interpolate(path[cut.index - 1], path[cut.index], cut.t);
  return [seam, ...path.slice(cut.index), ...path.slice(0, cut.index), seam];
}

/**
 * Drop the parts of a shape the scheduled pattern never runs: a shape often
 * starts at a depot or continues to another branch, which would draw a line far
 * past the first and last halte. The path is cut where the terminal halte sit,
 * and the cut is undone whenever it would orphan a halte or swallow the loop the
 * route actually drives.
 */
function trimPathToStops(path: LatLng[], stops: RouteStop[]): LatLng[] {
  if (path.length < 3 || stops.length < 2) return path;

  const chordLength = pathLength(stops.map((stop) => ({ lat: stop.lat, lng: stop.lng })));
  const first = stops[0];
  const last = stops[stops.length - 1];
  const start = projectOnPath(path, { lat: first.lat, lng: first.lng });
  const end = projectOnPath(path, { lat: last.lat, lng: last.lng });
  if (!start || !end || start.index >= end.index) return path;

  const trimmed: LatLng[] = [
    interpolate(path[start.index - 1], path[start.index], start.t),
    ...path.slice(start.index, end.index),
    interpolate(path[end.index - 1], path[end.index], end.t),
  ];

  // A collapsed result would mean the cut removed the loop the route drives.
  if (pathLength(trimmed) < Math.max(0.5 * chordLength, 500)) return path;

  // Every halte must still sit on the remaining path.
  for (const stop of stops) {
    if (distanceToPath(trimmed, { lat: stop.lat, lng: stop.lng }) > TRIM_STOP_TOLERANCE_M) {
      return path;
    }
  }

  return roundPath(trimmed);
}

/**
 * Read `shapes.txt` and keep only the requested shape ids.
 *
 * The file holds ~240k rows, so it is parsed line by line with the column offsets
 * resolved from the header instead of going through {@link toRecords}; the
 * geometry is then simplified to the corners the map needs.
 */
async function readShapePaths(needed: Set<string>): Promise<Map<string, LatLng[]>> {
  const paths = new Map<string, LatLng[]>();
  if (needed.size === 0) return paths;

  const text = await readFile(path.join(GTFS_DIR, "shapes.txt"), "utf8");
  const lines = text.split("\n");
  const header = (lines[0] ?? "").replace(/\r$/, "").split(",");
  const idAt = header.indexOf("shape_id");
  const sequenceAt = header.indexOf("shape_pt_sequence");
  const latAt = header.indexOf("shape_pt_lat");
  const lngAt = header.indexOf("shape_pt_lon");
  if (idAt < 0 || sequenceAt < 0 || latAt < 0 || lngAt < 0) return paths;

  const raw = new Map<string, { sequence: number; lat: number; lng: number }[]>();

  for (let index = 1; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line) continue;
    const cells = line.replace(/\r$/, "").split(",");
    const shapeId = cells[idAt];
    if (!needed.has(shapeId)) continue;

    const list = raw.get(shapeId) ?? [];
    list.push({ sequence: num(cells[sequenceAt]), lat: num(cells[latAt]), lng: num(cells[lngAt]) });
    raw.set(shapeId, list);
  }

  for (const [shapeId, list] of raw) {
    list.sort((a, b) => a.sequence - b.sequence);
    const points = list
      .filter((point) => point.lat !== 0 || point.lng !== 0)
      .map((point) => ({ lat: point.lat, lng: point.lng }));
    const simplified = roundPath(simplifyPath(points, SHAPE_SIMPLIFY_M));
    if (simplified.length >= 2) paths.set(shapeId, simplified);
  }

  return paths;
}

async function buildGtfsData(): Promise<GtfsData> {
  const [routeRows, stopRows, tripRows, stopTimeRows, frequencyRows, fareRows, fareRuleRows] =
    await Promise.all([
      readTable("routes.txt"),
      readTable("stops.txt"),
      readTable("trips.txt"),
      readTable("stop_times.txt"),
      readTable("frequencies.txt"),
      readTable("fare_attributes.txt"),
      readTable("fare_rules.txt"),
    ]);

  /* ----------------------------- Stops ----------------------------- */

  const stops: StopSummary[] = stopRows
    .filter((row) => Boolean(row.stop_id))
    .map((row) => ({
      id: row.stop_id,
      code: row.stop_code?.trim() ? row.stop_code.trim() : null,
      name: row.stop_name?.trim() || row.stop_id,
      lat: num(row.stop_lat),
      lng: num(row.stop_lon),
      stop_type: num(row.location_type, 0),
    }));
  const stopById = new Map(stops.map((stop) => [stop.id, stop] as const));
  stops.sort((a, b) => a.name.localeCompare(b.name, "id") || a.id.localeCompare(b.id));

  /* ----------------------------- Trips ----------------------------- */

  const tripRoute = new Map<string, string>();
  const tripDirection = new Map<string, string>();
  const tripShape = new Map<string, string>();
  for (const row of tripRows) {
    if (!row.trip_id) continue;
    tripRoute.set(row.trip_id, row.route_id);
    tripDirection.set(row.trip_id, row.direction_id === "1" ? "1" : "0");
    if (row.shape_id?.trim()) tripShape.set(row.trip_id, row.shape_id.trim());
  }

  const tripStops = new Map<string, { stop_id: string; stop_sequence: number }[]>();
  for (const row of stopTimeRows) {
    if (!row.trip_id || !row.stop_id) continue;
    const list = tripStops.get(row.trip_id) ?? [];
    list.push({ stop_id: row.stop_id, stop_sequence: num(row.stop_sequence) });
    tripStops.set(row.trip_id, list);
  }
  for (const list of tripStops.values()) list.sort((a, b) => a.stop_sequence - b.stop_sequence);

  const routeDirTrips = new Map<string, Map<string, string[]>>();
  for (const [tripId, routeId] of tripRoute) {
    const direction = tripDirection.get(tripId) ?? "0";
    let byDirection = routeDirTrips.get(routeId);
    if (!byDirection) {
      byDirection = new Map();
      routeDirTrips.set(routeId, byDirection);
    }
    const list = byDirection.get(direction) ?? [];
    list.push(tripId);
    byDirection.set(direction, list);
  }

  /* ------------------- Route patterns / stop counts ---------------- */

  const routePatterns = new Map<string, { ke: RouteStop[]; kembali: RouteStop[] }>();
  const routeHalteCount = new Map<string, number>();
  /** Shape of the representative trip per `routeId|direction`, plus its halte. */
  const routeShapeIds = new Map<string, { stops: RouteStop[]; shapeId: string }>();
  const neededShapes = new Set<string>();
  const directionLabels: [string, "ke" | "kembali"][] = [
    ["0", "ke"],
    ["1", "kembali"],
  ];

  for (const row of routeRows) {
    if (!row.route_id) continue;
    const byDirection = routeDirTrips.get(row.route_id);
    const patterns: { ke: RouteStop[]; kembali: RouteStop[] } = { ke: [], kembali: [] };

    for (const [directionId, label] of directionLabels) {
      const tripId = pickRepresentativeTrip(byDirection?.get(directionId), tripStops);
      patterns[label] = buildPattern(tripId, tripStops, stopById);

      // The representative trip owns the drawn pattern, so its own shape is the
      // alignment that matches it; shapes of other trips are branch variants.
      const shapeId = tripId ? tripShape.get(tripId) : undefined;
      if (shapeId && patterns[label].length >= 2) {
        routeShapeIds.set(`${row.route_id}|${label}`, { stops: patterns[label], shapeId });
        neededShapes.add(shapeId);
      }
    }

    routePatterns.set(row.route_id, patterns);

    const unique = new Set<string>();
    for (const stop of patterns.ke) unique.add(stop.stop_id);
    for (const stop of patterns.kembali) unique.add(stop.stop_id);
    routeHalteCount.set(row.route_id, unique.size);
  }

  /* ------------------- Road geometry (shapes.txt) ------------------ */

  const shapePaths = await readShapePaths(neededShapes);
  const routeGeometry = new Map<string, LatLng[]>();

  for (const [key, { stops, shapeId }] of routeShapeIds) {
    const shape = shapePaths.get(shapeId);
    if (!shape) continue;

    // Loops are rotated first so the seam sits on the terminal halte; the trim
    // then only removes the depot runs at either end of an open alignment.
    const trimmed = trimPathToStops(rotateClosedPathToStops(shape, stops), stops);
    if (trimmed.length >= 2) routeGeometry.set(key, trimmed);
  }

  const routes: RouteSummary[] = routeRows
    .filter((row) => Boolean(row.route_id))
    .map((row) => ({
      id: row.route_id,
      short_name: row.route_short_name?.trim() || row.route_id,
      long_name: row.route_long_name?.trim() || "",
      description: row.route_desc?.trim() || "Lainnya",
      route_type: num(row.route_type, 3),
      color: (row.route_color?.trim() || "000000").replace(/^#/, ""),
      text_color: (row.route_text_color?.trim() || "FFFFFF").replace(/^#/, ""),
      jumlah_halte: routeHalteCount.get(row.route_id) ?? 0,
    }))
    .sort(
      (a, b) =>
        a.short_name.localeCompare(b.short_name, "id", { numeric: true }) ||
        a.id.localeCompare(b.id),
    );
  const routeById = new Map(routes.map((route) => [route.id, route] as const));

  /* --------------------------- Stop routes ------------------------- */

  const stopRoutes = new Map<string, StopRouteRef[]>();
  const seenRef = new Set<string>();
  for (const [tripId, rows] of tripStops) {
    const routeId = tripRoute.get(tripId);
    if (!routeId) continue;
    const route = routeById.get(routeId);
    if (!route) continue;
    const directionId = num(tripDirection.get(tripId), 0);

    for (const row of rows) {
      const key = `${row.stop_id}|${routeId}|${directionId}`;
      if (seenRef.has(key)) continue;
      seenRef.add(key);
      const list = stopRoutes.get(row.stop_id) ?? [];
      list.push({
        route_id: routeId,
        short_name: route.short_name,
        long_name: route.long_name,
        direction_id: directionId,
      });
      stopRoutes.set(row.stop_id, list);
    }
  }
  for (const list of stopRoutes.values()) {
    list.sort((a, b) => a.route_id.localeCompare(b.route_id) || a.direction_id - b.direction_id);
  }

  /* ----------------------------- Fares ----------------------------- */

  const fares: Fare[] = fareRows
    .filter((row) => Boolean(row.fare_id))
    .map((row) => ({
      id: row.fare_id,
      price: num(row.price),
      currency: row.currency_type?.trim() || "IDR",
      payment_method: num(row.payment_method),
      transfers: numOrNull(row.transfers),
      transfer_duration: numOrNull(row.transfer_duration),
    }));
  const fareById = new Map(fares.map((fare) => [fare.id, fare] as const));
  fares.sort((a, b) => a.id.localeCompare(b.id));

  const routeFareIds = new Map<string, Set<string>>();
  for (const row of fareRuleRows) {
    if (!row.route_id || !row.fare_id) continue;
    const set = routeFareIds.get(row.route_id) ?? new Set<string>();
    set.add(row.fare_id);
    routeFareIds.set(row.route_id, set);
  }
  const routeFares = new Map<string, Fare[]>();
  for (const [routeId, ids] of routeFareIds) {
    const list: Fare[] = [];
    for (const id of ids) {
      const fare = fareById.get(id);
      if (fare) list.push(fare);
    }
    list.sort((a, b) => a.id.localeCompare(b.id));
    routeFares.set(routeId, list);
  }

  /* ---------------------- Frequencies / schedules ------------------ */

  const routeFrekuensi = new Map<string, RouteFrequency[]>();
  const schedules: ScheduleHeadway[] = [];
  for (const row of frequencyRows) {
    if (!row.trip_id) continue;
    const routeId = tripRoute.get(row.trip_id);
    if (!routeId) continue;

    const frequency: RouteFrequency = {
      trip_id: row.trip_id,
      start_time: row.start_time,
      end_time: row.end_time,
      headway_secs: num(row.headway_secs),
    };
    const list = routeFrekuensi.get(routeId) ?? [];
    list.push(frequency);
    routeFrekuensi.set(routeId, list);

    schedules.push({
      trip_id: row.trip_id,
      route_id: routeId,
      start_time: frequency.start_time,
      end_time: frequency.end_time,
      headway_secs: frequency.headway_secs,
      exact_times: num(row.exact_times),
    });
  }

  return {
    attribution: GTFS_ATTRIBUTION,
    routes,
    routeById,
    routePatterns,
    routeGeometry,
    routeFares,
    routeFrekuensi,
    fares,
    stops,
    stopById,
    stopRoutes,
    schedules,
  };
}

let cached: Promise<GtfsData> | null = null;

/** Load and cache the parsed feed for the lifetime of the server process. */
export function loadGtfs(): Promise<GtfsData> {
  if (!cached) cached = buildGtfsData();
  return cached;
}
