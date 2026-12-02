"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQuery, fetchJson } from "@/lib/api/fetcher";
import type {
  ActivityRow,
  BusDetailDto,
  BusOption,
  BusStatus,
  DriverActivityItem,
  DriverHistoryItem,
  DriverOverview,
  DriverRow,
  FleetMapPoint,
  FleetRow,
  IncidentDetailDto,
  IncidentSummaryDto,
  MaintenanceDto,
  NotificationDto,
  AuditRow,
  PublicFleetDto,
  PublicIncidentDto,
  RouteOption,
  SessionUser,
} from "@/types/ops";

export interface PaginatedMeta {
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}

export interface AdminStatsPayload {
  stats: {
    totalBuses: number;
    inService: number;
    refueling: number;
    charging: number;
    maintenance: number;
    breakdown: number;
    outOfService: number;
    activeIncidents: number;
    criticalIncidents: number;
    totalDrivers: number;
    activeDrivers: number;
    onShiftDrivers: number;
    openMaintenance: number;
    unverifiedIncidents: number;
  };
  recentLogs: {
    id: string;
    fleetNumber: string;
    status: BusStatus;
    note: string | null;
    authorName: string;
    createdAt: string;
  }[];
}

export interface OpsOptions {
  buses: BusOption[];
  routes: RouteOption[];
  supervisors: { id: string; name: string; email: string }[];
}

export const opsKeys = {
  session: ["ops", "session"] as const,
  notifications: ["ops", "notifications"] as const,
  driverOverview: ["ops", "driver", "overview"] as const,
  driverHistory: ["ops", "driver", "history"] as const,
  driverIncidents: ["ops", "driver", "incidents"] as const,
  adminStats: ["ops", "admin", "stats"] as const,
  fleet: (params: Record<string, unknown>) => ["ops", "fleet", params] as const,
  fleetMap: ["ops", "fleet", "map"] as const,
  options: ["ops", "options"] as const,
  drivers: (params: Record<string, unknown>) => ["ops", "drivers", params] as const,
  driver: (id: string) => ["ops", "driver-detail", id] as const,
  incidents: (params: Record<string, unknown>) => ["ops", "incidents", params] as const,
  incident: (id: string) => ["ops", "incident", id] as const,
  maintenance: (params: Record<string, unknown>) => ["ops", "maintenance", params] as const,
  audit: (params: Record<string, unknown>) => ["ops", "audit", params] as const,
  activity: (params: Record<string, unknown>) => ["ops", "activity", params] as const,
  buses: ["ops", "buses"] as const,
  bus: (id: string) => ["ops", "bus", id] as const,
  publicIncidents: (routeId?: string) => ["ops", "public-incidents", routeId ?? ""] as const,
  publicFleet: ["ops", "public-fleet"] as const,
};

/* ------------------------------- session ------------------------------- */

export function useSessionQuery() {
  return useQuery({
    queryKey: opsKeys.session,
    queryFn: async () => {
      const envelope = await fetchJson<{ user: SessionUser | null }>("/api/auth/session");
      return envelope.data.user;
    },
    staleTime: 1000 * 60,
  });
}

export function useNotificationsQuery(enabled = true, pollMs = 20_000) {
  return useQuery({
    queryKey: opsKeys.notifications,
    queryFn: async () => {
      const envelope = await fetchJson<{ items: NotificationDto[]; unread: number }>(
        "/api/notifications",
      );
      return envelope.data;
    },
    enabled,
    refetchInterval: pollMs > 0 ? pollMs : false,
    staleTime: 5_000,
  });
}

/* -------------------------------- driver ------------------------------- */

export function useDriverOverviewQuery() {
  return useQuery({
    queryKey: opsKeys.driverOverview,
    queryFn: async () => {
      const envelope = await fetchJson<DriverOverview>("/api/driver/me");
      return envelope.data;
    },
    staleTime: 10_000,
  });
}

export function useDriverHistoryQuery() {
  return useQuery({
    queryKey: opsKeys.driverHistory,
    queryFn: async () => {
      const envelope = await fetchJson<DriverHistoryItem[]>("/api/driver/history");
      return envelope.data;
    },
    staleTime: 15_000,
  });
}

export function useDriverIncidentsQuery() {
  return useQuery({
    queryKey: opsKeys.driverIncidents,
    queryFn: async () => {
      const envelope = await fetchJson<IncidentSummaryDto[]>("/api/driver/incidents");
      return envelope.data;
    },
    staleTime: 15_000,
  });
}

/* -------------------------------- admin -------------------------------- */

export function useAdminStatsQuery(pollMs = 30_000, enabled = true) {
  return useQuery({
    queryKey: opsKeys.adminStats,
    queryFn: async () => {
      const envelope = await fetchJson<AdminStatsPayload>("/api/admin/stats");
      return envelope.data;
    },
    enabled,
    refetchInterval: pollMs > 0 ? pollMs : false,
  });
}

export function useFleetQuery(params: {
  q?: string;
  status?: string;
  sort?: string;
  dir?: "asc" | "desc";
  page?: number;
  perPage?: number;
}) {
  return useQuery({
    queryKey: opsKeys.fleet(params),
    queryFn: async () => {
      const envelope = await fetchJson<FleetRow[], PaginatedMeta>(
        `/api/admin/fleet${buildQuery(params)}`,
      );
      return { items: envelope.data, meta: envelope.meta as PaginatedMeta };
    },
    placeholderData: (previous) => previous,
  });
}

export function useFleetMapQuery() {
  return useQuery({
    queryKey: opsKeys.fleetMap,
    queryFn: async () => {
      const envelope = await fetchJson<
        FleetMapPoint[],
        { staleThresholdMinutes: number; disclaimer: string }
      >("/api/admin/fleet/map");
      return { points: envelope.data, meta: envelope.meta };
    },
    refetchInterval: 60_000,
  });
}

export function useOpsOptionsQuery(enabled = true) {
  return useQuery({
    queryKey: opsKeys.options,
    queryFn: async () => {
      const envelope = await fetchJson<OpsOptions>("/api/admin/options");
      return envelope.data;
    },
    enabled,
    staleTime: 60_000,
  });
}

export function useDriversQuery(params: {
  q?: string;
  status?: string;
  page?: number;
  perPage?: number;
}) {
  return useQuery({
    queryKey: opsKeys.drivers(params),
    queryFn: async () => {
      const envelope = await fetchJson<DriverRow[], PaginatedMeta>(
        `/api/admin/drivers${buildQuery(params)}`,
      );
      return { items: envelope.data, meta: envelope.meta as PaginatedMeta };
    },
    placeholderData: (previous) => previous,
  });
}

export function useDriverDetailQuery(id: string | null) {
  return useQuery({
    queryKey: opsKeys.driver(id ?? ""),
    queryFn: async () => {
      const envelope = await fetchJson<{
        driver: DriverRow;
        activity: DriverActivityItem[];
      }>(`/api/admin/drivers/${encodeURIComponent(id!)}`);
      return envelope.data;
    },
    enabled: Boolean(id),
  });
}

export function useAdminIncidentsQuery(params: {
  q?: string;
  status?: string;
  page?: number;
  perPage?: number;
}) {
  return useQuery({
    queryKey: opsKeys.incidents(params),
    queryFn: async () => {
      const envelope = await fetchJson<IncidentSummaryDto[], PaginatedMeta>(
        `/api/admin/incidents${buildQuery(params)}`,
      );
      return { items: envelope.data, meta: envelope.meta as PaginatedMeta };
    },
    placeholderData: (previous) => previous,
  });
}

export function useIncidentDetailQuery(id: string | null) {
  return useQuery({
    queryKey: opsKeys.incident(id ?? ""),
    queryFn: async () => {
      const envelope = await fetchJson<IncidentDetailDto>(
        `/api/admin/incidents/${encodeURIComponent(id!)}`,
      );
      return envelope.data;
    },
    enabled: Boolean(id),
  });
}

export function useMaintenanceQuery(params: {
  q?: string;
  status?: string;
  page?: number;
  perPage?: number;
}) {
  return useQuery({
    queryKey: opsKeys.maintenance(params),
    queryFn: async () => {
      const envelope = await fetchJson<MaintenanceDto[], PaginatedMeta>(
        `/api/admin/maintenance${buildQuery(params)}`,
      );
      return { items: envelope.data, meta: envelope.meta as PaginatedMeta };
    },
    placeholderData: (previous) => previous,
  });
}

export function useAuditQuery(params: { q?: string; page?: number; perPage?: number }) {
  return useQuery({
    queryKey: opsKeys.audit(params),
    queryFn: async () => {
      const envelope = await fetchJson<AuditRow[], PaginatedMeta>(
        `/api/admin/audit${buildQuery(params)}`,
      );
      return { items: envelope.data, meta: envelope.meta as PaginatedMeta };
    },
    placeholderData: (previous) => previous,
  });
}

/** Merged fleet activity feed backing the dashboard activity table. */
export function useActivityQuery(params: {
  q?: string;
  type?: string;
  sort?: string;
  dir?: "asc" | "desc";
  page?: number;
  perPage?: number;
  enabled?: boolean;
}) {
  const { enabled = true, ...rest } = params;

  return useQuery({
    queryKey: opsKeys.activity(rest),
    queryFn: async () => {
      const envelope = await fetchJson<ActivityRow[], PaginatedMeta>(
        `/api/admin/activity${buildQuery(rest)}`,
      );
      return { items: envelope.data, meta: envelope.meta as PaginatedMeta };
    },
    enabled,
    placeholderData: (previous) => previous,
  });
}

export function useBusesQuery() {
  return useQuery({
    queryKey: opsKeys.buses,
    queryFn: async () => {
      const envelope = await fetchJson<BusOption[]>("/api/admin/buses");
      return envelope.data;
    },
    staleTime: 30_000,
  });
}

export function useBusDetailQuery(id: string | null) {
  return useQuery({
    queryKey: opsKeys.bus(id ?? ""),
    queryFn: async () => {
      const envelope = await fetchJson<BusDetailDto>(`/api/admin/buses/${encodeURIComponent(id!)}`);
      return envelope.data;
    },
    enabled: Boolean(id),
  });
}

/* ------------------------------- public -------------------------------- */

/** Public incident feed, optionally narrowed to one route (ops id or GTFS id). */
export function usePublicIncidentsQuery(
  params: { routeId?: string; routeGtfsId?: string } | string = {},
) {
  const query = typeof params === "string" ? { routeId: params } : params;

  return useQuery({
    queryKey: opsKeys.publicIncidents(query.routeId ?? query.routeGtfsId),
    queryFn: async () => {
      const envelope = await fetchJson<PublicIncidentDto[]>(
        `/api/public/incidents${buildQuery({
          routeId: query.routeId,
          routeGtfsId: query.routeGtfsId,
        })}`,
      );
      return envelope.data;
    },
    refetchInterval: 60_000,
  });
}

export function usePublicFleetQuery() {
  return useQuery({
    queryKey: opsKeys.publicFleet,
    queryFn: async () => {
      const envelope = await fetchJson<PublicFleetDto[]>("/api/public/fleet");
      return envelope.data;
    },
    refetchInterval: 60_000,
  });
}

/* ------------------------------ mutations ------------------------------ */

export function useInvalidate() {
  const queryClient = useQueryClient();
  return (keys: readonly (readonly unknown[])[]) =>
    Promise.all(keys.map((key) => queryClient.invalidateQueries({ queryKey: key })));
}

export function usePostMutation<T>(url: string, invalidateKeys: readonly (readonly unknown[])[]) {
  const invalidate = useInvalidate();

  return useMutation({
    mutationFn: async (body: unknown) => {
      const envelope = await fetchJson<T>(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body ?? {}),
      });
      return envelope.data;
    },
    onSuccess: () => invalidate(invalidateKeys),
  });
}

export function usePatchMutation<T>(url: string, invalidateKeys: readonly (readonly unknown[])[]) {
  const invalidate = useInvalidate();

  return useMutation({
    mutationFn: async (body: unknown) => {
      const envelope = await fetchJson<T>(url, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body ?? {}),
      });
      return envelope.data;
    },
    onSuccess: () => invalidate(invalidateKeys),
  });
}