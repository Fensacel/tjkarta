import { ApiError } from "@/lib/api/client";
import { loadGtfs } from "@/lib/services/gtfs";
import {
  nearbyQuerySchema,
  routeQuerySchema,
  scheduleQuerySchema,
  stopQuerySchema,
} from "@/lib/validators/transjakarta";
import type {
  Attribution,
  DatasetStats,
  Fare,
  NearbyStop,
  PaginatedResult,
  PaginationMeta,
  RouteDetail,
  RouteSummary,
  ScheduleHeadway,
  StopDetail,
  StopSummary,
} from "@/types/transjakarta";

/**
 * Data access layer for the TransJakarta GTFS feed.
 *
 * Every function here reads from the static feed shipped in `file_gtfs/`
 * (see {@link loadGtfs}) instead of calling a remote API, so no API key or
 * network access is required. The public signatures are unchanged so route
 * handlers and the journey planner keep working as-is.
 */

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function buildMeta(
  total: number,
  page: number,
  perPage: number,
  attribution: Attribution,
): PaginationMeta {
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  return { total, page, per_page: perPage, total_pages: totalPages, attribution };
}

/** Slice a full list down to a single page and describe it with pagination meta. */
function paginate<T>(
  items: T[],
  page: number,
  perPage: number,
  attribution: Attribution,
): PaginatedResult<T> {
  const start = (page - 1) * perPage;
  return {
    items: items.slice(start, start + perPage),
    meta: buildMeta(items.length, page, perPage, attribution),
  };
}

/** Case-insensitive substring match across any of the given fields. */
function matchesTerm(term: string, values: (string | null | undefined)[]): boolean {
  const needle = term.toLowerCase();
  return values.some((value) => (value ? value.toLowerCase().includes(needle) : false));
}

/** Great-circle distance in metres between two WGS84 coordinates. */
function haversineMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const earthRadius = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.min(1, Math.sqrt(h)));
}

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */

export interface RouteListParams {
  q?: string;
  page?: number;
  per_page?: number;
}

export async function listRoutes(
  params: RouteListParams = {},
): Promise<PaginatedResult<RouteSummary>> {
  const query = routeQuerySchema.parse({
    q: params.q?.trim() || undefined,
    page: params.page ?? 1,
    per_page: params.per_page ?? 20,
  });

  const data = await loadGtfs();
  const term = query.q;
  const filtered = term
    ? data.routes.filter((route) =>
        matchesTerm(term, [route.id, route.short_name, route.long_name, route.description]),
      )
    : data.routes;

  return paginate(filtered, query.page, query.per_page, data.attribution);
}

export async function getRoute(id: string): Promise<RouteDetail> {
  const data = await loadGtfs();
  const summary = data.routeById.get(id);

  if (!summary) {
    throw new ApiError({
      code: "NOT_FOUND",
      status: 404,
      message: `Rute ${id} tidak ditemukan pada data GTFS.`,
    });
  }

  return {
    ...summary,
    // Route detail omits the aggregate count in the summary shape; re-attach it.
    tarif: (data.routeFares.get(id) ?? []).map((fare) => ({
      id: fare.id,
      price: fare.price,
      currency: fare.currency,
    })),
    frekuensi: data.routeFrekuensi.get(id) ?? [],
    halte: data.routePatterns.get(id) ?? { ke: [], kembali: [] },
    jumlah_halte: summary.jumlah_halte,
  };
}

/** Every route in the feed, sorted for stable listing. */
export async function getAllRoutes(): Promise<RouteSummary[]> {
  const data = await loadGtfs();
  return data.routes;
}

/* ------------------------------------------------------------------ */
/* Stops                                                               */
/* ------------------------------------------------------------------ */

export interface StopListParams {
  q?: string;
  page?: number;
  per_page?: number;
}

export async function listStops(
  params: StopListParams = {},
): Promise<PaginatedResult<StopSummary>> {
  const query = stopQuerySchema.parse({
    q: params.q?.trim() || undefined,
    page: params.page ?? 1,
    per_page: params.per_page ?? 20,
  });

  const data = await loadGtfs();
  const term = query.q;
  const filtered = term
    ? data.stops.filter((stop) => matchesTerm(term, [stop.id, stop.code, stop.name]))
    : data.stops;

  return paginate(filtered, query.page, query.per_page, data.attribution);
}

export interface NearbyParams {
  lat: number;
  lng: number;
  radius?: number;
  limit?: number;
}

export async function getNearbyStops(
  params: NearbyParams,
): Promise<{ items: NearbyStop[]; attribution: Attribution }> {
  const query = nearbyQuerySchema.parse(params);
  const data = await loadGtfs();

  const items: NearbyStop[] = [];
  for (const stop of data.stops) {
    const distance = haversineMeters(query.lat, query.lng, stop.lat, stop.lng);
    if (distance > query.radius) continue;
    items.push({ ...stop, distance_m: Math.round(distance) });
  }
  items.sort((a, b) => a.distance_m - b.distance_m);

  return { items: items.slice(0, query.limit), attribution: data.attribution };
}

export async function getStop(id: string): Promise<StopDetail> {
  const data = await loadGtfs();
  const stop = data.stopById.get(id);

  if (!stop) {
    throw new ApiError({
      code: "NOT_FOUND",
      status: 404,
      message: `Halte ${id} tidak ditemukan pada data GTFS.`,
    });
  }

  return { ...stop, rute: data.stopRoutes.get(id) ?? [] };
}

/* ------------------------------------------------------------------ */
/* Fares                                                               */
/* ------------------------------------------------------------------ */

export async function listFares(): Promise<{ items: Fare[]; attribution: Attribution }> {
  const data = await loadGtfs();
  return { items: data.fares, attribution: data.attribution };
}

/* ------------------------------------------------------------------ */
/* Schedules                                                           */
/* ------------------------------------------------------------------ */

export interface ScheduleParams {
  rute?: string;
  page?: number;
  per_page?: number;
}

export async function listSchedules(
  params: ScheduleParams = {},
): Promise<PaginatedResult<ScheduleHeadway>> {
  const query = scheduleQuerySchema.parse({
    rute: params.rute?.trim() || undefined,
    page: params.page ?? 1,
    per_page: params.per_page ?? 100,
  });

  const data = await loadGtfs();
  const term = query.rute;
  const filtered = term ? data.schedules.filter((row) => row.route_id === term) : data.schedules;

  return paginate(filtered, query.page, query.per_page, data.attribution);
}

/* ------------------------------------------------------------------ */
/* Aggregates                                                          */
/* ------------------------------------------------------------------ */

/**
 * Dashboard statistics, all derived from the static feed:
 * - total routes / stops: row counts of `routes.txt` and `stops.txt`
 * - service types: grouped from the route description field
 * - fare categories: row count of `fare_attributes.txt`
 */
export async function getDatasetStats(): Promise<{
  stats: DatasetStats;
  attribution: Attribution;
}> {
  const data = await loadGtfs();

  const serviceTypeMap = new Map<string, number>();
  for (const route of data.routes) {
    const key = route.description || "Lainnya";
    serviceTypeMap.set(key, (serviceTypeMap.get(key) ?? 0) + 1);
  }

  const serviceTypes = [...serviceTypeMap.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  return {
    stats: {
      totalRoutes: data.routes.length,
      totalStops: data.stops.length,
      serviceTypes,
      fareCategories: data.fares.length,
    },
    attribution: data.attribution,
  };
}

/** Distinct service families present in the feed, most frequent first. */
export async function getServiceTypes(): Promise<string[]> {
  const data = await loadGtfs();
  const counts = new Map<string, number>();

  for (const route of data.routes) {
    if (!route.description) continue;
    counts.set(route.description, (counts.get(route.description) ?? 0) + 1);
  }

  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
}

/** Resolve a curated list of well-known corridors against the feed. */
export async function getRoutesByIds(ids: string[]): Promise<RouteSummary[]> {
  const data = await loadGtfs();
  const byId = new Map(data.routes.map((route) => [route.id, route] as const));

  return ids
    .map((id) => byId.get(id))
    .filter((route): route is RouteSummary => Boolean(route));
}
