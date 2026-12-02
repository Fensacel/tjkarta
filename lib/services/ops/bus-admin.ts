import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { badRequest, forbidden, notFound, type AuthUser } from "@/lib/auth/guard";
import { recordAudit } from "@/lib/services/ops/audit";
import { notifyAdmins, notifyUser } from "@/lib/services/ops/notifications";
import { BUS_STATUS_LABELS } from "@/lib/utils/ops-labels";
import { getBusDetail } from "@/lib/services/ops/fleet";

/**
 * A driver may only ever touch the bus they are assigned to. Administrators are
 * exempt; every other role is rejected.
 */
export async function assertDriverOwnsBus(actor: AuthUser, busId: string): Promise<void> {
  if (actor.role === "ADMIN") return;

  if (actor.role !== "DRIVER" || actor.busId !== busId) {
    throw forbidden("Anda hanya dapat mengubah bus yang ditugaskan kepada Anda.");
  }
}

export interface CreateBusInput {
  fleetNumber: string;
  plateNumber: string;
  busType: "DIESEL" | "ELECTRIC" | "HYBRID";
  capacity?: number | null;
  routeId?: string | null;
  isPublicStatus: boolean;
}

/** Register a new bus. Newly registered buses start as OUT_OF_SERVICE. */
export async function createBus(actor: AuthUser, input: CreateBusInput, request?: Request) {
  if (input.routeId) {
    const route = await prisma.route.findUnique({ where: { id: input.routeId } });
    if (!route) throw badRequest("Rute operasional tidak ditemukan.");
  }

  const bus = await prisma.bus.create({
    data: {
      fleetNumber: input.fleetNumber,
      plateNumber: input.plateNumber.toUpperCase(),
      busType: input.busType,
      capacity: input.capacity ?? null,
      isPublicStatus: input.isPublicStatus,
      status: "OUT_OF_SERVICE",
      statusNote: "Bus terdaftar, menunggu penugasan operasional.",
    },
  });

  await recordAudit({
    actor,
    action: "BUS_CREATED",
    entityType: "Bus",
    entityId: bus.id,
    metadata: { fleetNumber: bus.fleetNumber, busType: bus.busType },
    request,
  });

  return getBusDetail(bus.id);
}

export interface UpdateBusInput {
  fleetNumber?: string;
  plateNumber?: string;
  busType?: "DIESEL" | "ELECTRIC" | "HYBRID";
  capacity?: number | null;
  active?: boolean;
  isPublicStatus?: boolean;
  routeId?: string | null;
  status?: keyof typeof BUS_STATUS_LABELS;
  statusNote?: string | null;
}

/** Edit bus data, availability and (optionally) its current operational status. */
export async function updateBus(
  actor: AuthUser,
  busId: string,
  input: UpdateBusInput,
  request?: Request,
) {
  const existing = await prisma.bus.findUnique({ where: { id: busId } });
  if (!existing) throw notFound("Bus tidak ditemukan.");

  const data: Prisma.BusUpdateInput = {};

  if (input.fleetNumber !== undefined) data.fleetNumber = input.fleetNumber;
  if (input.plateNumber !== undefined) data.plateNumber = input.plateNumber.toUpperCase();
  if (input.busType !== undefined) data.busType = input.busType;
  if (input.capacity !== undefined) data.capacity = input.capacity;
  if (input.active !== undefined) data.active = input.active;
  if (input.isPublicStatus !== undefined) data.isPublicStatus = input.isPublicStatus;

  if (input.status !== undefined) {
    data.status = input.status;
    data.statusUpdatedAt = new Date();
    if (input.statusNote !== undefined) data.statusNote = input.statusNote;
  }

  const assignments = await prisma.driverAssignment.findMany({
    where: { busId, active: true },
    select: { id: true, driverId: true },
  });

  const bus = await prisma.$transaction(async (tx) => {
    if (input.status !== undefined) {
      await tx.busStatusLog.create({
        data: {
          busId,
          authorUserId: actor.id,
          status: input.status,
          note: input.statusNote ?? "Status diubah oleh administrator.",
          publicVisible: true,
        },
      });
    }

    if (input.routeId !== undefined) {
      for (const assignment of assignments) {
        await tx.driverAssignment.update({
          where: { id: assignment.id },
          data: { routeId: input.routeId },
        });
      }
    }

    return tx.bus.update({ where: { id: busId }, data });
  });

  if (input.status !== undefined) {
    await notifyAdmins({
      kind: "DRIVER_STATUS_CHANGED",
      title: `Status ${bus.fleetNumber} diperbarui administrator`,
      body: `Status baru: ${BUS_STATUS_LABELS[bus.status]}.`,
      entityType: "Bus",
      entityId: busId,
    });
  }

  if (input.routeId !== undefined) {
    for (const assignment of assignments) {
      await notifyUser(assignment.driverId, {
        kind: "ACCOUNT_UPDATED",
        title: "Penugasan rute diperbarui",
        body: `Rute operasional bus ${bus.fleetNumber} telah diubah administrator.`,
        entityType: "Bus",
        entityId: busId,
      });
    }
  }

  await recordAudit({
    actor,
    action: "BUS_UPDATED",
    entityType: "Bus",
    entityId: busId,
    metadata: { fields: Object.keys(data) },
    request,
  });

  return getBusDetail(busId);
}