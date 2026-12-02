import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { notFound, type AuthUser } from "@/lib/auth/guard";
import { recordAudit } from "@/lib/services/ops/audit";
import { notifyAdmins } from "@/lib/services/ops/notifications";
import { toMaintenanceDto } from "@/lib/services/ops/fleet";
import { MAINTENANCE_CATEGORY_LABELS } from "@/lib/utils/ops-labels";
import type { ListQuery } from "@/lib/validators/ops";

const maintenanceInclude = {
  bus: { select: { fleetNumber: true } },
  createdBy: { select: { name: true } },
} satisfies Prisma.MaintenanceRecordInclude;

export async function listMaintenance(query: ListQuery) {
  const where: Prisma.MaintenanceRecordWhereInput = {};

  if (query.status && query.status !== "ALL") {
    if (query.status === "SCHEDULED" || query.status === "UNSCHEDULED") {
      where.kind = query.status;
    } else {
      where.status = query.status as never;
    }
  }

  if (query.q) {
    where.OR = [
      { bus: { fleetNumber: { contains: query.q, mode: "insensitive" } } },
      { notes: { contains: query.q, mode: "insensitive" } },
    ];
  }

  const [total, rows] = await Promise.all([
    prisma.maintenanceRecord.count({ where }),
    prisma.maintenanceRecord.findMany({
      where,
      include: maintenanceInclude,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      skip: (query.page - 1) * query.perPage,
      take: query.perPage,
    }),
  ]);

  return {
    items: rows.map((record) => toMaintenanceDto(record, record.bus.fleetNumber)),
    total,
    page: query.page,
    perPage: query.perPage,
    totalPages: Math.max(1, Math.ceil(total / query.perPage)),
  };
}

export interface MaintenanceInput {
  busId: string;
  kind: "SCHEDULED" | "UNSCHEDULED";
  category: keyof typeof MAINTENANCE_CATEGORY_LABELS;
  status: "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  condition?: "GOOD" | "MINOR_ISSUE" | "MAJOR_ISSUE" | "UNSAFE" | null;
  scheduledFor?: Date | null;
  startedAt?: Date | null;
  completedAt?: Date | null;
  odometerKm?: number | null;
  notes?: string | null;
}

/** Schedule or log a maintenance job for a bus. */
export async function createMaintenance(
  actor: AuthUser,
  input: MaintenanceInput,
  request?: Request,
) {
  const bus = await prisma.bus.findUnique({
    where: { id: input.busId },
    select: { id: true, fleetNumber: true },
  });

  if (!bus) throw notFound("Bus tidak ditemukan.");

  const record = await prisma.maintenanceRecord.create({
    data: {
      busId: input.busId,
      kind: input.kind,
      category: input.category,
      status: input.status,
      condition: input.condition ?? null,
      scheduledFor: input.scheduledFor ?? null,
      startedAt: input.startedAt ?? null,
      completedAt: input.completedAt ?? null,
      odometerKm: input.odometerKm ?? null,
      notes: input.notes ?? null,
      createdById: actor.id,
    },
    include: maintenanceInclude,
  });

  await notifyAdmins({
    kind: "MAINTENANCE_SCHEDULED",
    title: `Perawatan ${bus.fleetNumber} dijadwalkan`,
    body: `${MAINTENANCE_CATEGORY_LABELS[input.category]} · status ${input.status}.`,
    entityType: "MaintenanceRecord",
    entityId: record.id,
  });

  await recordAudit({
    actor,
    action: "MAINTENANCE_CREATED",
    entityType: "MaintenanceRecord",
    entityId: record.id,
    metadata: { busId: input.busId, kind: input.kind, category: input.category },
    request,
  });

  return toMaintenanceDto(record, record.bus.fleetNumber);
}

/** Update an existing maintenance record (start, complete, cancel, notes). */
export async function updateMaintenance(
  actor: AuthUser,
  input: Partial<MaintenanceInput> & { id: string },
  request?: Request,
) {
  const existing = await prisma.maintenanceRecord.findUnique({
    where: { id: input.id },
    include: { bus: { select: { fleetNumber: true } } },
  });

  if (!existing) throw notFound("Catatan perawatan tidak ditemukan.");

  const data: Prisma.MaintenanceRecordUpdateInput = {};

  if (input.kind !== undefined) data.kind = input.kind;
  if (input.category !== undefined) data.category = input.category;
  if (input.condition !== undefined) data.condition = input.condition;
  if (input.scheduledFor !== undefined) data.scheduledFor = input.scheduledFor;
  if (input.startedAt !== undefined) data.startedAt = input.startedAt;
  if (input.completedAt !== undefined) data.completedAt = input.completedAt;
  if (input.odometerKm !== undefined) data.odometerKm = input.odometerKm;
  if (input.notes !== undefined) data.notes = input.notes;

  if (input.status !== undefined) {
    data.status = input.status;

    if (input.status === "IN_PROGRESS" && !existing.startedAt && input.startedAt === undefined) {
      data.startedAt = new Date();
    }

    if (input.status === "COMPLETED") {
      data.completedAt = input.completedAt ?? new Date();
      if (!data.startedAt && !existing.startedAt) data.startedAt = existing.createdAt;
    }
  }

  const record = await prisma.maintenanceRecord.update({
    where: { id: input.id },
    data,
    include: maintenanceInclude,
  });

  await recordAudit({
    actor,
    action: "MAINTENANCE_UPDATED",
    entityType: "MaintenanceRecord",
    entityId: record.id,
    metadata: { fields: Object.keys(data), busId: record.busId },
    request,
  });

  return toMaintenanceDto(record, record.bus.fleetNumber);
}