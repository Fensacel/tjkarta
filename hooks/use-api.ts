"use client";

import { useQuery } from "@tanstack/react-query";
import { buildQuery, fetchJson, shouldRetry } from "@/lib/api/fetcher";
import type {
  Attribution,
  DatasetStats,
  Fare,
  JourneySearchResult,
  LiveSnapshot,
  NearbyStop,
  PaginationMeta,
  RouteDetail,
  RouteSummary,
  ScheduleHeadway,
  StopDetail,
  StopSummary,
} from "@/types/transjakarta";

const FIVE_MINUTES = 1000 * 60 * 5;

/** Simulated fleet refresh cadence; the map animates between polls. */
export const LIVE_REFETCH_MS = 20_000;

/**
 * Corridors requested per poll. The API caps `limit` at its own `LIVE_MAX_LIMIT`
 * (120), and it orders corridors by halte count, so this is the widest slice of
 * the GTFS feed the simulated fleet can return in a single payload.
 */
export const LIVE_FLEET_LIMIT = 120;

export const queryKeys = {
  routes: (params: Record<string, unknown>) => ["routes", params] as const,
  route: (id: string) => ["route", id] as const,
  stops: (params: Record<string, unknown>) => ["stops", params] as const,
  stop: (id: string) => ["stop", id] as const,
  nearby: (lat: number, lng: number, radius: number) =>
    ["stops", "nearby", lat, lng, radius] as const,
  fares: () => ["fares"] as const,
  stats: () => ["stats"] as const,
  journey: (from: string, to: string) => ["journey", from, to] as const,
  schedules: (route: string) => ["schedules", route] as const,
  live: (service: string) => ["live", service] as const,
};

interface ListMeta {
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
  attribution: Attribution;
}

/* ------------------------------ Routes ------------------------------ */

export interface RouteFilters {
  q?: string;
  page?: number;
  perPage?: number;
  enabled?: boolean;
}

export function useRoutesQuery({ q, page = 1, perPage = 20, enabled = true }: RouteFilters) {
  return useQuery({
    queryKey: queryKeys.routes({ q, page, perPage }),
    queryFn: async () => {
      const envelope = await fetchJson<RouteSummary[], ListMeta>(
        `/api/transjakarta/routes${buildQuery({
          q,
          page,
          per_page: perPage,
        })}`,
      );
      return { items: envelope.data, meta: envelope.meta as ListMeta };
    },
    enabled,
    staleTime: FIVE_MINUTES,
    placeholderData: (previous) => previous,
    retry: shouldRetry,
  });
}

export function useRouteQuery(id: string | null) {
  return useQuery({
    queryKey: queryKeys.route(id ?? ""),
    queryFn: async () => {
      const envelope = await fetchJson<RouteDetail>(`/api/transjakarta/routes/${encodeURIComponent(id!)}`);
      return envelope.data;
    },
    enabled: Boolean(id),
    staleTime: FIVE_MINUTES,
    retry: shouldRetry,
  });
}

/* ------------------------------- Stops ------------------------------ */

export function useStopsQuery({ q, page = 1, perPage = 20, enabled = true }: RouteFilters) {
  return useQuery({
    queryKey: queryKeys.stops({ q, page, perPage }),
    queryFn: async () => {
      const envelope = await fetchJson<StopSummary[], ListMeta>(
        `/api/transjakarta/stops${buildQuery({
          q,
          page,
          per_page: perPage,
        })}`,
      );
      return { items: envelope.data, meta: envelope.meta as ListMeta };
    },
    enabled,
    staleTime: FIVE_MINUTES,
    placeholderData: (previous) => previous,
    retry: shouldRetry,
  });
}

export function useStopQuery(id: string | null) {
  return useQuery({
    queryKey: queryKeys.stop(id ?? ""),
    queryFn: async () => {
      const envelope = await fetchJson<StopDetail>(`/api/transjakarta/stops/${encodeURIComponent(id!)}`);
      return envelope.data;
    },
    enabled: Boolean(id),
    staleTime: FIVE_MINUTES,
    retry: shouldRetry,
  });
}

export interface NearbyOptions {
  radius?: number;
  limit?: number;
  enabled?: boolean;
}

export function useNearbyStopsQuery(
  coords: { lat: number; lng: number } | null,
  { radius = 1000, limit = 20, enabled = true }: NearbyOptions = {},
) {
  return useQuery({
    queryKey: queryKeys.nearby(coords?.lat ?? 0, coords?.lng ?? 0, radius),
    queryFn: async () => {
      const envelope = await fetchJson<NearbyStop[]>(
        `/api/transjakarta/stops/nearby${buildQuery({
          lat: coords!.lat,
          lng: coords!.lng,
          radius,
          limit,
        })}`,
      );
      return { items: envelope.data, meta: envelope.meta };
    },
    enabled: Boolean(coords) && enabled,
    staleTime: 1000 * 60,
    retry: shouldRetry,
  });
}

/* ------------------------------- Fares ------------------------------ */

export function useFaresQuery() {
  return useQuery({
    queryKey: queryKeys.fares(),
    queryFn: async () => {
      const envelope = await fetchJson<Fare[], { attribution: Attribution }>(
        "/api/transjakarta/fares",
      );
      return { items: envelope.data, meta: envelope.meta };
    },
    staleTime: 1000 * 60 * 30,
    retry: shouldRetry,
  });
}

/* ------------------------------- Stats ------------------------------ */

export function useStatsQuery() {
  return useQuery({
    queryKey: queryKeys.stats(),
    queryFn: async () => {
      const envelope = await fetchJson<DatasetStats>("/api/transjakarta/stats");
      return { stats: envelope.data, meta: envelope.meta };
    },
    staleTime: FIVE_MINUTES,
    retry: shouldRetry,
  });
}

/* --------------------------- Simulated live fleet -------------------- */

/**
 * Poll the simulated fleet. The payload carries corridor geometry plus planned
 * offsets, so the map keeps animating locally between refreshes.
 */
export function useLiveFleetQuery(service: string) {
  return useQuery({
    queryKey: queryKeys.live(service),
    queryFn: async () => {
      const envelope = await fetchJson<LiveSnapshot, { attribution: Attribution }>(
        `/api/transjakarta/live${buildQuery({ service, limit: LIVE_FLEET_LIMIT })}`,
      );
      return { snapshot: envelope.data, attribution: envelope.meta?.attribution };
    },
    staleTime: LIVE_REFETCH_MS,
    refetchInterval: LIVE_REFETCH_MS,
    refetchIntervalInBackground: false,
    placeholderData: (previous) => previous,
    retry: shouldRetry,
  });
}

/* ------------------------------ Journey ----------------------------- */

export function useJourneyQuery(from: string | null, to: string | null) {
  return useQuery({
    queryKey: queryKeys.journey(from ?? "", to ?? ""),
    queryFn: async () => {
      const envelope = await fetchJson<JourneySearchResult>(
        `/api/transjakarta/journey${buildQuery({ from, to })}`,
      );
      return envelope.data;
    },
    enabled: Boolean(from && to && from !== to),
    staleTime: 1000 * 30,
    retry: shouldRetry,
  });
}

/* ----------------------------- Schedules ---------------------------- */

export function useSchedulesQuery(rute: string | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.schedules(rute ?? ""),
    queryFn: async () => {
      const envelope = await fetchJson<ScheduleHeadway[], PaginationMeta>(
        `/api/transjakarta/schedules${buildQuery({ rute }) }`,
      );
      return { items: envelope.data, meta: envelope.meta };
    },
    enabled: enabled && Boolean(rute),
    staleTime: FIVE_MINUTES,
    retry: shouldRetry,
  });
}