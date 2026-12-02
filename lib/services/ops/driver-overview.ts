import { prisma } from "@/lib/db/prisma";
import { forbidden, type AuthUser } from "@/lib/auth/guard";
import { GPS_STALE_MINUTES } from "@/lib/services/ops/fleet";
import { minutesBetween } from "@/lib/utils/format";
import {
  BUS_STATUS_LABELS,
  INCIDENT_CATEGORY_LABELS,
  INCIDENT_STATUS_LABELS,
  VEHICLE_CONDITION_LABELS,
} from "@/lib/utils/ops-labels";
import type { DriverHistoryItem, DriverOverview } from "@/types/ops";

/** Everything the driver dashboard needs, in one round trip. */
export async function getDriverOverview(actor: AuthUser): Promise<DriverOverview> {
  if (!actor.driverId) throw forbidden("Profil pengemudi belum aktif.");

  const driver = await prisma.driver.findUnique({
    where: { id: actor.driverId },
    include: {
      currentBus: {
        select: {
          id: true,
          fleetNumber: true,
          plateNumber: true,
          busType: true,
          status: true,
          statusUpdatedAt: true,
          statusNote: true,
          lastLatitude: true,
          lastLongitude: true,
          lastLocationAt: true,
        },
      },
      assignments: {
        where: { active: true },
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          route: { select: { id: true, routeId: true, shortName: true, longName: true } },
          trip: { select: { id: true, tripId: true, headsign: true } },
        },
      },
    },
  });

  if (!driver) throw forbidden("Profil pengemudi tidak ditemukan.");

  const [lastShift, openIncidentCount] = await Promise.all([
    prisma.driverAssignment.findFirst({
      where: { driverId: driver.id, endedAt: { not: null } },
      orderBy: { endedAt: "desc" },
      select: { startedAt: true, endedAt: true },
    }),
    prisma.incident.count({
      where: {
        driverId: driver.id,
        status: { in: ["REPORTED", "UNDER_REVIEW", "VERIFIED", "IN_PROGRESS"] },
      },
    }),
  ]);

  const assignment = driver.assignments[0] ?? null;
  const notices: string[] = [];

  if (!driver.currentBus) {
    notices.push("Belum ada bus yang ditugaskan. Hubungi administrator operasional.");
  } else {
    const statusAgeMinutes = Math.round(
      (Date.now() - driver.currentBus.statusUpdatedAt.getTime()) / 60000,
    );

    if (statusAgeMinutes > 180) {
      notices.push(
        `Status bus terakhir diperbarui ${statusAgeMinutes} menit lalu. Perbarui bila ada perubahan.`,
      );
    }
  }

  if (!driver.currentBus?.lastLocationAt) {
    notices.push(
      "Posisi GPS bus belum pernah dilaporkan. Kirim posisi saat berada di jalan.",
    );
  } else {
    const gpsAge = Math.round((Date.now() - driver.currentBus.lastLocationAt.getTime()) / 60000);

    if (gpsAge > GPS_STALE_MINUTES) {
      notices.push(`Posisi GPS terakhir ${gpsAge} menit lalu dan dianggap kedaluwarsa.`);
    }
  }

  if (assignment && assignment.shiftStatus === "OFF_SHIFT") {
    notices.push("Shift belum dimulai. Mulai shift agar aktivitas tercatat.");
  }

  if (openIncidentCount > 0) {
    notices.push(`Ada ${openIncidentCount} laporan insiden Anda yang masih diproses.`);
  }

  return {
    driver: {
      id: driver.id,
      licenseNumber: driver.licenseNumber,
      phone: driver.phone,
      active: driver.active,
      hiredAt: driver.hiredAt?.toISOString() ?? null,
    },
    assignment: assignment
      ? {
          id: assignment.id,
          busId: assignment.busId,
          startedAt: assignment.startedAt?.toISOString() ?? null,
          endedAt: assignment.endedAt?.toISOString() ?? null,
          shiftStatus: assignment.shiftStatus,
          route: assignment.route,
          trip: assignment.trip,
        }
      : null,
    bus: driver.currentBus
      ? {
          id: driver.currentBus.id,
          fleetNumber: driver.currentBus.fleetNumber,
          plateNumber: driver.currentBus.plateNumber,
          busType: driver.currentBus.busType,
          status: driver.currentBus.status,
          statusUpdatedAt: driver.currentBus.statusUpdatedAt.toISOString(),
          statusNote: driver.currentBus.statusNote,
          lastLatitude: driver.currentBus.lastLatitude,
          lastLongitude: driver.currentBus.lastLongitude,
          lastLocationAt: driver.currentBus.lastLocationAt?.toISOString() ?? null,
        }
      : null,
    assignedRouteId: assignment?.route?.id ?? null,
    lastShiftMinutes: minutesBetween(lastShift?.startedAt, lastShift?.endedAt),
    openIncidentCount,
    notices,
  };
}

/** Personal activity history: status reports, shifts, incidents, conditions. */
export async function getDriverHistory(actor: AuthUser, limit = 60) {
  if (!actor.driverId) throw forbidden("Profil pengemudi belum aktif.");

  const [statusLogs, assignments, incidents, conditions] = await Promise.all([
    prisma.busStatusLog.findMany({
      where: { driverId: actor.driverId },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: { bus: { select: { fleetNumber: true } } },
    }),
    prisma.driverAssignment.findMany({
      where: { driverId: actor.driverId, startedAt: { not: null } },
      orderBy: { startedAt: "desc" },
      take: limit,
      include: {
        bus: { select: { fleetNumber: true } },
        route: { select: { shortName: true } },
      },
    }),
    prisma.incident.findMany({
      where: { driverId: actor.driverId },
      orderBy: { occurredAt: "desc" },
      take: limit,
      select: {
        id: true,
        code: true,
        category: true,
        status: true,
        occurredAt: true,
        description: true,
      },
    }),
    prisma.maintenanceRecord.findMany({
      where: { createdById: actor.id },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: { bus: { select: { fleetNumber: true } } },
    }),
  ]);

  const items: DriverHistoryItem[] = [
    ...statusLogs.map((log) => ({
      id: `status-${log.id}`,
      kind: "STATUS" as const,
      at: log.createdAt.toISOString(),
      title: `${log.bus.fleetNumber}: ${BUS_STATUS_LABELS[log.status]}`,
      detail: log.note ?? log.facilityName ?? "Tanpa catatan tambahan.",
    })),
    ...assignments.flatMap((assignment) => {
      const route = assignment.route ? ` · ${assignment.route.shortName}` : "";
      const start: DriverHistoryItem = {
        id: `shift-start-${assignment.id}`,
        kind: "SHIFT",
        at: (assignment.startedAt ?? assignment.createdAt).toISOString(),
        title: `Shift dimulai · ${assignment.bus.fleetNumber}${route}`,
        detail: assignment.notes ?? "Shift operasional dimulai.",
      };

      if (!assignment.endedAt) return [start];

      const end: DriverHistoryItem = {
        id: `shift-end-${assignment.id}`,
        kind: "SHIFT",
        at: assignment.endedAt.toISOString(),
        title: `Shift berakhir · ${assignment.bus.fleetNumber}${route}`,
        detail: `${minutesBetween(assignment.startedAt, assignment.endedAt) ?? 0} menit tercatat.`,
      };

      return [start, end];
    }),
    ...incidents.map((incident) => ({
      id: `incident-${incident.id}`,
      kind: "INCIDENT" as const,
      at: incident.occurredAt.toISOString(),
      title: `${incident.code} · ${INCIDENT_CATEGORY_LABELS[incident.category]}`,
      detail: `${INCIDENT_STATUS_LABELS[incident.status]} — ${incident.description.slice(0, 120)}`,
    })),
    ...conditions.map((record) => ({
      id: `condition-${record.id}`,
      kind: "CONDITION" as const,
      at: record.createdAt.toISOString(),
      title: `Laporan kondisi ${record.bus.fleetNumber}`,
      detail: record.condition
        ? VEHICLE_CONDITION_LABELS[record.condition]
        : (record.notes ?? "Laporan kondisi kendaraan."),
    })),
  ];

  return items
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, limit);
}