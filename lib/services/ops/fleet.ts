import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { BUS_STATUS_LABELS } from "@/lib/utils/ops-labels";
import type { BusStatus, FleetMapPoint, FleetRow, BusOption, RouteOption } from "@/types/ops";
import type { ListQuery } from "@/lib/validators/ops";

/** A GPS fix older than this is flagged as stale in the fleet map. */
export const GPS_STALE_MINUTES = 30;

export function routeLabel(route: { shortName: string; longName: string } | null) {
  return route ? `${route.shortName} · ${route.longName}` : null;
}

export const assignmentInclude = {
  assignments: {
    where: { active: true },
    orderBy: { createdAt: "desc" },
    take: 1,
    include: {
      driver: { select: { user: { select: { name: true } } } },
      route: { select: { shortName: true, longName: true } },
    },
  },
} satisfies Prisma.BusInclude;

export type BusWithAssignment = Prisma.BusGetPayload<{ include: typeof assignmentInclude }>;

export async function findBusWithAssignment(busId: string) {
  return prisma.bus.findUnique({ where: { id: busId }, include: assignmentInclude });
}

function toFleetRow(bus: BusWithAssignment, incident: FleetRow["activeIncident"]): FleetRow {
  const assignment = bus.assignments[0] ?? null;

  return {
    id: bus.id,
    fleetNumber: bus.fleetNumber,
    plateNumber: bus.plateNumber,
    busType: bus.busType,
    status: bus.status,
    statusUpdatedAt: bus.statusUpdatedAt.toISOString(),
    statusNote: bus.statusNote,
    isPublicStatus: bus.isPublicStatus,
    active: bus.active,
    isDemoRecord: bus.isDemoRecord,
    driverName: assignment?.driver.user.name ?? null,
    routeLabel: routeLabel(assignment?.route ?? null),
    lastLatitude: bus.lastLatitude,
    lastLongitude: bus.lastLongitude,
    lastLocationAt: bus.lastLocationAt?.toISOString() ?? null,
    activeIncident: incident,
  };
}

const SORTABLE = {
  fleetNumber: "fleetNumber",
  plateNumber: "plateNumber",
  status: "status",
  statusUpdatedAt: "statusUpdatedAt",
} as const;

/** Admin fleet monitoring table: search, filter, sort, pagination. */
export async function listFleetRows(query: ListQuery) {
  const where: Prisma.BusWhereInput = {};

  if (query.q) {
    where.OR = [
      { fleetNumber: { contains: query.q, mode: "insensitive" } },
      { plateNumber: { contains: query.q, mode: "insensitive" } },
      {
        assignments: {
          some: {
            active: true,
            driver: { user: { name: { contains: query.q, mode: "insensitive" } } },
          },
        },
      },
    ];
  }

  if (query.status && query.status in BUS_STATUS_LABELS) {
    where.status = query.status as BusStatus;
  }

  const orderByField =
    SORTABLE[(query.sort ?? "fleetNumber") as keyof typeof SORTABLE] ?? "fleetNumber";

  const [total, rows] = await Promise.all([
    prisma.bus.count({ where }),
    prisma.bus.findMany({
      where,
      include: assignmentInclude,
      orderBy: { [orderByField]: query.dir },
      skip: (query.page - 1) * query.perPage,
      take: query.perPage,
    }),
  ]);

  const openIncidents = await prisma.incident.findMany({
    where: {
      status: { in: ["REPORTED", "UNDER_REVIEW", "VERIFIED", "IN_PROGRESS"] },
      busId: { in: rows.map((bus) => bus.id) },
    },
    select: { id: true, code: true, category: true, status: true, busId: true },
    orderBy: { occurredAt: "desc" },
  });

  const incidentByBus = new Map<string, FleetRow["activeIncident"]>();

  for (const incident of openIncidents) {
    if (incident.busId && !incidentByBus.has(incident.busId)) {
      incidentByBus.set(incident.busId, {
        id: incident.id,
        code: incident.code,
        category: incident.category,
        status: incident.status,
      });
    }
  }

  return {
    items: rows.map((bus) => toFleetRow(bus, incidentByBus.get(bus.id) ?? null)),
    total,
    page: query.page,
    perPage: query.perPage,
    totalPages: Math.max(1, Math.ceil(total / query.perPage)),
  };
}

/**
 * Fleet map points. Only buses with an actually recorded GPS fix are returned;
 * positions are never simulated, interpolated or refreshed automatically.
 */
export async function listFleetMapPoints(): Promise<FleetMapPoint[]> {
  const buses = await prisma.bus.findMany({
    where: { active: true, lastLatitude: { not: null }, lastLongitude: { not: null } },
    select: {
      id: true,
      fleetNumber: true,
      busType: true,
      status: true,
      lastLatitude: true,
      lastLongitude: true,
      lastLocationAt: true,
    },
    orderBy: { lastLocationAt: "desc" },
  });

  const now = Date.now();

  return buses.map((bus) => {
    const ageMinutes = bus.lastLocationAt
      ? Math.round((now - bus.lastLocationAt.getTime()) / 60000)
      : null;

    return {
      id: bus.id,
      fleetNumber: bus.fleetNumber,
      busType: bus.busType,
      status: bus.status,
      latitude: bus.lastLatitude as number,
      longitude: bus.lastLongitude as number,
      lastLocationAt: (bus.lastLocationAt ?? new Date()).toISOString(),
      stale: ageMinutes === null || ageMinutes > GPS_STALE_MINUTES,
      ageMinutes,
    };
  });
}

export async function listBusOptions(): Promise<BusOption[]> {
  return prisma.bus.findMany({
    select: {
      id: true,
      fleetNumber: true,
      plateNumber: true,
      busType: true,
      status: true,
      active: true,
    },
    orderBy: { fleetNumber: "asc" },
  });
}

export async function listRouteOptions(): Promise<RouteOption[]> {
  return prisma.route.findMany({
    select: { id: true, routeId: true, shortName: true, longName: true },
    orderBy: { shortName: "asc" },
  });
}

function toMaintenanceDto(
  record: Prisma.MaintenanceRecordGetPayload<{
    include: { createdBy: { select: { name: true } } };
  }>,
  fleetNumber: string,
) {
  return {
    id: record.id,
    busId: record.busId,
    fleetNumber,
    kind: record.kind,
    category: record.category,
    status: record.status,
    condition: record.condition,
    scheduledFor: record.scheduledFor?.toISOString() ?? null,
    startedAt: record.startedAt?.toISOString() ?? null,
    completedAt: record.completedAt?.toISOString() ?? null,
    odometerKm: record.odometerKm,
    notes: record.notes,
    createdAt: record.createdAt.toISOString(),
    createdByName: record.createdBy.name,
  };
}

export { toMaintenanceDto };

/** Full operational history for one bus (admin detail view). */
export async function getBusDetail(busId: string) {
  const bus = await prisma.bus.findUnique({
    where: { id: busId },
    include: {
      currentDrivers: {
        select: {
          id: true,
          licenseNumber: true,
          active: true,
          user: { select: { name: true } },
        },
      },
      assignments: {
        where: { active: true },
        include: { route: { select: { shortName: true, longName: true } } },
        take: 1,
      },
      statusLogs: {
        orderBy: { createdAt: "desc" },
        take: 25,
        include: {
          author: { select: { name: true } },
          driver: { select: { user: { select: { name: true } } } },
        },
      },
      maintenance: {
        orderBy: { createdAt: "desc" },
        take: 25,
        include: { createdBy: { select: { name: true } } },
      },
      energyLogs: {
        orderBy: { startedAt: "desc" },
        take: 25,
        include: { driver: { select: { user: { select: { name: true } } } } },
      },
      primaryIncidents: {
        orderBy: { occurredAt: "desc" },
        take: 10,
        select: { id: true, code: true, category: true, status: true },
      },
    },
  });

  if (!bus) return null;

  return {
    bus: {
      id: bus.id,
      fleetNumber: bus.fleetNumber,
      plateNumber: bus.plateNumber,
      busType: bus.busType,
      capacity: bus.capacity,
      status: bus.status,
      statusUpdatedAt: bus.statusUpdatedAt.toISOString(),
      statusNote: bus.statusNote,
      isPublicStatus: bus.isPublicStatus,
      active: bus.active,
      isDemoRecord: bus.isDemoRecord,
      lastLatitude: bus.lastLatitude,
      lastLongitude: bus.lastLongitude,
      lastLocationAt: bus.lastLocationAt?.toISOString() ?? null,
    },
    assignedDrivers: bus.currentDrivers.map((driver) => ({
      id: driver.id,
      name: driver.user.name,
      licenseNumber: driver.licenseNumber,
      active: driver.active,
    })),
    routeLabel: routeLabel(bus.assignments[0]?.route ?? null),
    statusLogs: bus.statusLogs.map((log) => ({
      id: log.id,
      status: log.status,
      note: log.note,
      facilityName: log.facilityName,
      latitude: log.latitude,
      longitude: log.longitude,
      estimatedCompletionAt: log.estimatedCompletionAt?.toISOString() ?? null,
      publicVisible: log.publicVisible,
      authorName: log.author.name,
      driverName: log.driver?.user.name ?? null,
      createdAt: log.createdAt.toISOString(),
    })),
    maintenance: bus.maintenance.map((record) => toMaintenanceDto(record, bus.fleetNumber)),
    energyLogs: bus.energyLogs.map((log) => ({
      id: log.id,
      kind: log.kind,
      facilityName: log.facilityName,
      startedAt: log.startedAt.toISOString(),
      estimatedCompletionAt: log.estimatedCompletionAt?.toISOString() ?? null,
      completedAt: log.completedAt?.toISOString() ?? null,
      litres: log.litres,
      kwh: log.kwh,
      notes: log.notes,
      driverName: log.driver?.user.name ?? null,
    })),
    incidents: bus.primaryIncidents.map((incident) => ({
      id: incident.id,
      code: incident.code,
      category: incident.category,
      status: incident.status,
    })),
  };
}