import { prisma } from "@/lib/db/prisma";
import { badRequest, forbidden, type AuthUser } from "@/lib/auth/guard";
import { recordAudit } from "@/lib/services/ops/audit";
import { notifyAdmins } from "@/lib/services/ops/notifications";
import { BUS_STATUS_LABELS } from "@/lib/utils/ops-labels";
import { assertDriverOwnsBus } from "@/lib/services/ops/bus-admin";
import { minutesBetween } from "@/lib/utils/format";
import type { BusStatus } from "@/types/ops";

export interface BusStatusInput {
  status: BusStatus;
  note?: string;
  latitude?: number;
  longitude?: number;
  facilityName?: string;
  startedAt?: Date | null;
  estimatedCompletionAt?: Date | null;
  photoUrls: string[];
  publicVisible: boolean;
}

/**
 * Record a driver-reported bus status change.
 *
 * The assignment is re-validated server side (never trusted from the client) and
 * the status log keeps author, timestamp and optional GPS fix. REFUELING and
 * CHARGING additionally create a fuel/charging log row.
 */
export async function applyBusStatus(
  actor: AuthUser,
  input: BusStatusInput,
  request?: Request,
) {
  if (!actor.driverId || !actor.busId) {
    throw forbidden("Anda belum ditugaskan pada bus mana pun.");
  }

  const busId = actor.busId;
  await assertDriverOwnsBus(actor, busId);

  const now = new Date();
  const hasGps = input.latitude !== undefined && input.longitude !== undefined;

  const result = await prisma.$transaction(async (tx) => {
    const log = await tx.busStatusLog.create({
      data: {
        busId,
        driverId: actor.driverId,
        authorUserId: actor.id,
        status: input.status,
        note: input.note ?? null,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        facilityName: input.facilityName ?? null,
        startedAt: input.startedAt ?? null,
        estimatedCompletionAt: input.estimatedCompletionAt ?? null,
        photoUrls: input.photoUrls,
        publicVisible: input.publicVisible,
      },
    });

    if (input.status === "REFUELING" || input.status === "CHARGING") {
      if (!input.facilityName) {
        throw badRequest("Lokasi fasilitas pengisian wajib diisi.");
      }

      await tx.fuelChargingLog.create({
        data: {
          busId,
          driverId: actor.driverId,
          kind: input.status === "CHARGING" ? "CHARGING" : "REFUELING",
          facilityName: input.facilityName,
          startedAt: input.startedAt ?? now,
          estimatedCompletionAt: input.estimatedCompletionAt ?? null,
          notes: input.note ?? null,
        },
      });
    }

    const bus = await tx.bus.update({
      where: { id: busId },
      data: {
        status: input.status,
        statusUpdatedAt: now,
        statusNote: input.note ?? null,
        ...(hasGps
          ? {
              lastLatitude: input.latitude as number,
              lastLongitude: input.longitude as number,
              lastLocationAt: now,
            }
          : {}),
      },
    });

    return { log, bus };
  });

  await notifyAdmins({
    kind: input.status === "BREAKDOWN" ? "BUS_BREAKDOWN" : "DRIVER_STATUS_CHANGED",
    title: `${result.bus.fleetNumber}: ${BUS_STATUS_LABELS[input.status]}`,
    body:
      input.note ??
      `Pengemudi ${actor.name} memperbarui status operasional bus ini.`,
    entityType: "Bus",
    entityId: busId,
  });

  await recordAudit({
    actor,
    action: "BUS_STATUS_REPORTED",
    entityType: "BusStatusLog",
    entityId: result.log.id,
    metadata: { busId, status: input.status, hasGps },
    request,
  });

  return {
    logId: result.log.id,
    bus: {
      id: result.bus.id,
      fleetNumber: result.bus.fleetNumber,
      status: result.bus.status,
      statusUpdatedAt: result.bus.statusUpdatedAt.toISOString(),
      statusNote: result.bus.statusNote,
    },
  };
}

/** Start the current shift. Requires an active assignment. */
export async function startShift(actor: AuthUser, note?: string, request?: Request) {
  if (!actor.driverId) throw forbidden("Profil pengemudi belum aktif.");

  const assignment = await prisma.driverAssignment.findFirst({
    where: { driverId: actor.driverId, active: true },
    orderBy: { createdAt: "desc" },
  });

  if (!assignment) throw forbidden("Belum ada penugasan bus aktif untuk memulai shift.");
  if (assignment.shiftStatus === "ON_SHIFT") throw badRequest("Shift Anda sudah berjalan.");

  const updated = await prisma.driverAssignment.update({
    where: { id: assignment.id },
    data: {
      shiftStatus: "ON_SHIFT",
      startedAt: new Date(),
      endedAt: null,
      notes: note ?? assignment.notes,
    },
  });

  await notifyAdmins({
    kind: "SHIFT_STARTED",
    title: `Shift dimulai: ${actor.name}`,
    body: note ?? "Pengemudi memulai shift operasional.",
    entityType: "DriverAssignment",
    entityId: updated.id,
  });

  await recordAudit({
    actor,
    action: "SHIFT_STARTED",
    entityType: "DriverAssignment",
    entityId: updated.id,
    metadata: { busId: updated.busId },
    request,
  });

  return { assignmentId: updated.id, startedAt: updated.startedAt?.toISOString() ?? null };
}

/** End the current shift; the assignment row is kept as history. */
export async function endShift(actor: AuthUser, note?: string, request?: Request) {
  if (!actor.driverId) throw forbidden("Profil pengemudi belum aktif.");

  const assignment = await prisma.driverAssignment.findFirst({
    where: { driverId: actor.driverId, active: true, shiftStatus: "ON_SHIFT" },
    orderBy: { createdAt: "desc" },
  });

  if (!assignment) throw badRequest("Tidak ada shift yang sedang berjalan.");

  const endedAt = new Date();

  const updated = await prisma.driverAssignment.update({
    where: { id: assignment.id },
    data: { shiftStatus: "OFF_SHIFT", endedAt, notes: note ?? assignment.notes },
  });

  await notifyAdmins({
    kind: "SHIFT_ENDED",
    title: `Shift berakhir: ${actor.name}`,
    body: note ?? "Pengemudi mengakhiri shift operasional.",
    entityType: "DriverAssignment",
    entityId: updated.id,
  });

  await recordAudit({
    actor,
    action: "SHIFT_ENDED",
    entityType: "DriverAssignment",
    entityId: updated.id,
    metadata: {
      busId: updated.busId,
      startedAt: updated.startedAt?.toISOString() ?? null,
      durationMinutes: minutesBetween(updated.startedAt, endedAt),
    },
    request,
  });

  return {
    assignmentId: updated.id,
    endedAt: endedAt.toISOString(),
    durationMinutes: minutesBetween(updated.startedAt, endedAt),
  };
}

/** Driver-submitted vehicle condition report (creates an unscheduled repair). */
export async function reportVehicleCondition(
  actor: AuthUser,
  input: { condition: "GOOD" | "MINOR_ISSUE" | "MAJOR_ISSUE" | "UNSAFE"; notes?: string; photoUrls: string[] },
  request?: Request,
) {
  if (!actor.driverId || !actor.busId) {
    throw forbidden("Anda belum ditugaskan pada bus mana pun.");
  }

  const busId = actor.busId;
  await assertDriverOwnsBus(actor, busId);

  const record = await prisma.maintenanceRecord.create({
    data: {
      busId,
      kind: input.condition === "GOOD" ? "SCHEDULED" : "UNSCHEDULED",
      category: "OTHER",
      status: input.condition === "GOOD" ? "PLANNED" : "IN_PROGRESS",
      condition: input.condition,
      notes: input.notes ?? null,
      startedAt: input.condition === "GOOD" ? null : new Date(),
      createdById: actor.id,
      odometerKm: null,
    },
    include: { bus: { select: { fleetNumber: true } } },
  });

  await notifyAdmins({
    kind: "MAINTENANCE_SCHEDULED",
    title: `Laporan kondisi ${record.bus.fleetNumber}`,
    body: input.notes ?? `Pengemudi melaporkan kondisi kendaraan: ${input.condition}.`,
    entityType: "MaintenanceRecord",
    entityId: record.id,
  });

  await recordAudit({
    actor,
    action: "VEHICLE_CONDITION_REPORTED",
    entityType: "MaintenanceRecord",
    entityId: record.id,
    metadata: { busId, condition: input.condition, photos: input.photoUrls.length },
    request,
  });

  return { id: record.id, condition: record.condition, status: record.status };
}

/**
 * Store a GPS fix reported by the driver application. The bus row only keeps the
 * last received coordinates - no simulated or interpolated movement.
 */
export async function pingBusLocation(
  actor: AuthUser,
  input: { latitude: number; longitude: number },
) {
  if (!actor.driverId || !actor.busId) {
    throw forbidden("Anda belum ditugaskan pada bus mana pun.");
  }

  const busId = actor.busId;
  await assertDriverOwnsBus(actor, busId);

  const now = new Date();

  const bus = await prisma.bus.update({
    where: { id: busId },
    data: {
      lastLatitude: input.latitude,
      lastLongitude: input.longitude,
      lastLocationAt: now,
    },
    select: { id: true, fleetNumber: true, lastLatitude: true, lastLongitude: true, lastLocationAt: true },
  });

  return {
    busId: bus.id,
    fleetNumber: bus.fleetNumber,
    latitude: bus.lastLatitude,
    longitude: bus.lastLongitude,
    recordedAt: bus.lastLocationAt?.toISOString() ?? now.toISOString(),
  };
}