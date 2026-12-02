import { prisma } from "@/lib/db/prisma";
import type { ActivityRow, ActivityKind } from "@/types/ops";
import {
  BUS_STATUS_LABELS,
  BUS_STATUS_TONES,
  ENERGY_KIND_LABELS,
  INCIDENT_CATEGORY_LABELS,
  INCIDENT_SEVERITY_LABELS,
  INCIDENT_STATUS_LABELS,
  INCIDENT_STATUS_TONES,
  MAINTENANCE_CATEGORY_LABELS,
  MAINTENANCE_STATUS_LABELS,
} from "@/lib/utils/ops-labels";

/**
 * Merged fleet activity feed for the command dashboard.
 *
 * Rows come from four operational tables only - bus status reports, incidents,
 * maintenance records and refuelling/charging logs. Nothing is synthesised: a
 * row exists because an operator, driver or administrator wrote it. Geospatial
 * ("GPS delayed") and ETA style events are deliberately absent because the
 * platform receives no authorised vehicle position feed.
 */
const WINDOW_PER_SOURCE = 200;

const MAINTENANCE_TONES: Record<string, ActivityRow["tone"]> = {
  PLANNED: "warning",
  IN_PROGRESS: "accent",
  COMPLETED: "success",
  CANCELLED: "outline",
};

export interface ActivityQuery {
  q?: string;
  /** `ALL` or one of the four source kinds. */
  type?: string;
  sort?: string;
  dir?: "asc" | "desc";
  page: number;
  perPage: number;
}

async function collectRows(): Promise<ActivityRow[]> {
  const [statusLogs, incidents, maintenance, energy] = await Promise.all([
    prisma.busStatusLog.findMany({
      orderBy: { createdAt: "desc" },
      take: WINDOW_PER_SOURCE,
      include: {
        bus: { select: { id: true, fleetNumber: true } },
        author: { select: { name: true } },
      },
    }),
    prisma.incident.findMany({
      orderBy: { updatedAt: "desc" },
      take: WINDOW_PER_SOURCE,
      include: {
        primaryRoute: { select: { shortName: true, longName: true } },
        primaryBus: { select: { fleetNumber: true } },
      },
    }),
    prisma.maintenanceRecord.findMany({
      orderBy: { updatedAt: "desc" },
      take: WINDOW_PER_SOURCE,
      include: {
        bus: { select: { id: true, fleetNumber: true } },
        createdBy: { select: { name: true } },
      },
    }),
    prisma.fuelChargingLog.findMany({
      orderBy: { startedAt: "desc" },
      take: WINDOW_PER_SOURCE,
      include: { bus: { select: { id: true, fleetNumber: true } } },
    }),
  ]);

  const rows: ActivityRow[] = [];

  for (const log of statusLogs) {
    rows.push({
      id: `status-${log.id}`,
      kind: "STATUS" as ActivityKind,
      at: log.createdAt.toISOString(),
      vehicle: log.bus.fleetNumber,
      route: null,
      activity: `Status bus: ${BUS_STATUS_LABELS[log.status]}`,
      status: log.status,
      tone: BUS_STATUS_TONES[log.status],
      detail: log.note ?? (log.facilityName ? `Fasilitas ${log.facilityName}` : null),
      href: `/admin/buses/${log.bus.id}`,
    });
  }

  for (const incident of incidents) {
    const resolved = incident.status === "RESOLVED";
    rows.push({
      id: `incident-${incident.id}`,
      kind: "INCIDENT" as ActivityKind,
      at: (incident.resolvedAt ?? incident.updatedAt).toISOString(),
      vehicle: incident.primaryBus?.fleetNumber ?? incident.code,
      route: incident.primaryRoute
        ? `${incident.primaryRoute.shortName} · ${incident.primaryRoute.longName}`
        : null,
      activity: `${resolved ? "Insiden selesai" : "Laporan insiden"}: ${
        INCIDENT_CATEGORY_LABELS[incident.category]
      }`,
      status: incident.status,
      tone: INCIDENT_STATUS_TONES[incident.status],
      detail: `${INCIDENT_SEVERITY_LABELS[incident.verifiedSeverity ?? incident.severity]} · ${
        INCIDENT_STATUS_LABELS[incident.status]
      }`,
      href: `/admin/incidents/${incident.id}`,
    });
  }

  for (const record of maintenance) {
    rows.push({
      id: `maintenance-${record.id}`,
      kind: "MAINTENANCE" as ActivityKind,
      at: (record.completedAt ?? record.startedAt ?? record.createdAt).toISOString(),
      vehicle: record.bus.fleetNumber,
      route: null,
      activity: `${MAINTENANCE_STATUS_LABELS[record.status]}: ${
        MAINTENANCE_CATEGORY_LABELS[record.category]
      }`,
      status: record.status,
      tone: MAINTENANCE_TONES[record.status] ?? "secondary",
      detail: record.notes,
      href: "/admin/maintenance",
    });
  }

  for (const log of energy) {
    rows.push({
      id: `energy-${log.id}`,
      kind: "ENERGY" as ActivityKind,
      at: (log.completedAt ?? log.startedAt).toISOString(),
      vehicle: log.bus.fleetNumber,
      route: null,
      activity: `${ENERGY_KIND_LABELS[log.kind]} di ${log.facilityName}`,
      status: log.completedAt ? "COMPLETED" : "IN_PROGRESS",
      tone: log.completedAt ? "success" : "warning",
      detail:
        log.litres !== null
          ? `${log.litres} liter`
          : log.kwh !== null
            ? `${log.kwh} kWh`
            : log.notes,
      href: `/admin/buses/${log.bus.id}`,
    });
  }

  return rows;
}

/** Paginated, sortable activity feed across the four operational sources. */
export async function listActivityFeed(query: ActivityQuery) {
  const rows = await collectRows();
  const needle = query.q?.trim().toLowerCase();
  const type = query.type && query.type !== "ALL" ? query.type : null;

  const filtered = rows.filter((row) => {
    if (type && row.kind !== type) return false;
    if (!needle) return true;
    return (
      row.vehicle.toLowerCase().includes(needle) ||
      row.activity.toLowerCase().includes(needle) ||
      (row.route?.toLowerCase().includes(needle) ?? false) ||
      (row.detail?.toLowerCase().includes(needle) ?? false)
    );
  });

  const dir: "asc" | "desc" = query.dir === "asc" ? "asc" : "desc";
  const sort = query.sort ?? "time";

  // Default ordering is chronological; the other columns sort on the requested
  // field and fall back to the timestamp so equal keys stay stable.
  filtered.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  if (sort === "vehicle") {
    filtered.sort((a, b) => a.vehicle.localeCompare(b.vehicle));
  } else if (sort === "activity") {
    filtered.sort((a, b) => a.activity.localeCompare(b.activity));
  } else if (sort === "status") {
    filtered.sort((a, b) => a.status.localeCompare(b.status));
  }

  if (dir === "asc") filtered.reverse();

  const total = filtered.length;
  const start = (query.page - 1) * query.perPage;

  return {
    items: filtered.slice(start, start + query.perPage),
    total,
    page: query.page,
    perPage: query.perPage,
    totalPages: Math.max(1, Math.ceil(total / query.perPage)),
  };
}

