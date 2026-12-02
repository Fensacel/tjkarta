import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AdminStats } from "@/types/ops";
import type { ListQuery } from "@/lib/validators/ops";

/**
 * Dashboard counters. Every number is a fresh `count()` against the operations
 * database - nothing is estimated or hard coded.
 */
export async function getAdminStats(): Promise<AdminStats> {
  const ACTIVE_INCIDENT_STATUSES = ["REPORTED", "UNDER_REVIEW", "VERIFIED", "IN_PROGRESS"] as const;

  const [
    totalBuses,
    inService,
    refueling,
    charging,
    maintenance,
    breakdown,
    outOfService,
    activeIncidents,
    criticalIncidents,
    totalDrivers,
    activeDrivers,
    onShiftDrivers,
    openMaintenance,
    unverifiedIncidents,
  ] = await Promise.all([
    prisma.bus.count(),
    prisma.bus.count({ where: { status: "IN_SERVICE" } }),
    prisma.bus.count({ where: { status: "REFUELING" } }),
    prisma.bus.count({ where: { status: "CHARGING" } }),
    prisma.bus.count({ where: { status: "MAINTENANCE" } }),
    prisma.bus.count({ where: { status: "BREAKDOWN" } }),
    prisma.bus.count({ where: { status: "OUT_OF_SERVICE" } }),
    prisma.incident.count({ where: { status: { in: [...ACTIVE_INCIDENT_STATUSES] } } }),
    prisma.incident.count({
      where: {
        status: { in: [...ACTIVE_INCIDENT_STATUSES] },
        OR: [{ verifiedSeverity: "CRITICAL" }, { verifiedSeverity: null, severity: "CRITICAL" }],
      },
    }),
    prisma.driver.count(),
    prisma.driver.count({ where: { active: true } }),
    prisma.driverAssignment.count({ where: { active: true, shiftStatus: "ON_SHIFT" } }),
    prisma.maintenanceRecord.count({ where: { status: { in: ["PLANNED", "IN_PROGRESS"] } } }),
    prisma.incident.count({ where: { status: "REPORTED" } }),
  ]);

  return {
    totalBuses,
    inService,
    refueling,
    charging,
    maintenance,
    breakdown,
    outOfService,
    activeIncidents,
    criticalIncidents,
    totalDrivers,
    activeDrivers,
    onShiftDrivers,
    openMaintenance,
    unverifiedIncidents,
  };
}

/** Audit trail browser (admin only). */
export async function listAuditRows(query: ListQuery) {
  const where: Prisma.AuditLogWhereInput = {};

  if (query.q) {
    where.OR = [
      { action: { contains: query.q, mode: "insensitive" } },
      { entityType: { contains: query.q, mode: "insensitive" } },
      { actor: { name: { contains: query.q, mode: "insensitive" } } },
    ];
  }

  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.perPage,
      take: query.perPage,
      include: { actor: { select: { name: true } } },
    }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      actorName: row.actor?.name ?? null,
      actorRole: row.actorRole,
      ipAddress: row.ipAddress,
      createdAt: row.createdAt.toISOString(),
      metadata: row.metadata,
    })),
    total,
    page: query.page,
    perPage: query.perPage,
    totalPages: Math.max(1, Math.ceil(total / query.perPage)),
  };
}

/** Recent fleet activity for the dashboard timeline. */
export async function listRecentStatusLogs(limit = 8) {
  const logs = await prisma.busStatusLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      bus: { select: { fleetNumber: true } },
      author: { select: { name: true } },
    },
  });

  return logs.map((log) => ({
    id: log.id,
    fleetNumber: log.bus.fleetNumber,
    status: log.status,
    note: log.note,
    authorName: log.author.name,
    createdAt: log.createdAt.toISOString(),
  }));
}