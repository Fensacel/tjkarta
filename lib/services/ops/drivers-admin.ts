import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { badRequest, notFound, type AuthUser } from "@/lib/auth/guard";
import { hashPassword } from "@/lib/auth/password";
import { recordAudit } from "@/lib/services/ops/audit";
import { notifyUser } from "@/lib/services/ops/notifications";
import { routeLabel } from "@/lib/services/ops/fleet";
import type { ListQuery } from "@/lib/validators/ops";
import type { DriverRow } from "@/types/ops";

const driverInclude = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      active: true,
      isDemoAccount: true,
      lastLoginAt: true,
    },
  },
  currentBus: { select: { id: true, fleetNumber: true } },
  assignments: {
    where: { active: true },
    orderBy: { createdAt: "desc" },
    take: 1,
    include: { route: { select: { shortName: true, longName: true } } },
  },
} satisfies Prisma.DriverInclude;

type DriverWithRelations = Prisma.DriverGetPayload<{ include: typeof driverInclude }>;

export function toDriverRow(driver: DriverWithRelations, openIncidentCount: number): DriverRow {
  const assignment = driver.assignments[0] ?? null;

  return {
    id: driver.id,
    userId: driver.user.id,
    name: driver.user.name,
    email: driver.user.email,
    phone: driver.phone,
    licenseNumber: driver.licenseNumber,
    active: driver.active && driver.user.active,
    isDemoAccount: driver.user.isDemoAccount,
    busId: driver.currentBus?.id ?? null,
    busFleetNumber: driver.currentBus?.fleetNumber ?? null,
    routeLabel: routeLabel(assignment?.route ?? null),
    shiftStatus: assignment?.shiftStatus ?? "OFF_SHIFT",
    openIncidentCount,
    lastLoginAt: driver.user.lastLoginAt?.toISOString() ?? null,
    createdAt: driver.createdAt.toISOString(),
  };
}

/** Driver roster with search, active filter and pagination. */
export async function listDrivers(query: ListQuery) {
  const where: Prisma.DriverWhereInput = {};

  if (query.q) {
    where.OR = [
      { user: { name: { contains: query.q, mode: "insensitive" } } },
      { user: { email: { contains: query.q, mode: "insensitive" } } },
      { licenseNumber: { contains: query.q, mode: "insensitive" } },
      { currentBus: { fleetNumber: { contains: query.q, mode: "insensitive" } } },
    ];
  }

  if (query.status === "ACTIVE") where.active = true;
  if (query.status === "INACTIVE") where.active = false;

  const [total, rows] = await Promise.all([
    prisma.driver.count({ where }),
    prisma.driver.findMany({
      where,
      include: driverInclude,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.perPage,
      take: query.perPage,
    }),
  ]);

  const counts = await prisma.incident.groupBy({
    by: ["driverId"],
    where: {
      driverId: { in: rows.map((driver) => driver.id) },
      status: { in: ["REPORTED", "UNDER_REVIEW", "VERIFIED", "IN_PROGRESS"] },
    },
    _count: { _all: true },
  });

  const countByDriver = new Map(counts.map((row) => [row.driverId, row._count._all]));

  return {
    items: rows.map((driver) => toDriverRow(driver, countByDriver.get(driver.id) ?? 0)),
    total,
    page: query.page,
    perPage: query.perPage,
    totalPages: Math.max(1, Math.ceil(total / query.perPage)),
  };
}

export async function getDriverById(driverId: string) {
  const driver = await prisma.driver.findUnique({
    where: { id: driverId },
    include: driverInclude,
  });

  if (!driver) throw notFound("Pengemudi tidak ditemukan.");

  const openIncidentCount = await prisma.incident.count({
    where: {
      driverId,
      status: { in: ["REPORTED", "UNDER_REVIEW", "VERIFIED", "IN_PROGRESS"] },
    },
  });

  return toDriverRow(driver, openIncidentCount);
}

/** Attach a driver to a bus/route, closing the previous active assignment. */
async function assignDriver(
  tx: Prisma.TransactionClient,
  driverId: string,
  busId: string | null,
  routeId: string | null,
  actorId: string,
) {
  await tx.driverAssignment.updateMany({
    where: { driverId, active: true },
    data: { active: false, endedAt: new Date(), shiftStatus: "OFF_SHIFT" },
  });

  if (!busId) {
    await tx.driver.update({ where: { id: driverId }, data: { currentBusId: null } });
    return null;
  }

  await tx.driver.update({ where: { id: driverId }, data: { currentBusId: busId } });

  return tx.driverAssignment.create({
    data: { driverId, busId, routeId, createdById: actorId, active: true },
  });
}

/** Create a driver account plus profile in one transaction. */
export async function createDriver(
  actor: AuthUser,
  input: {
    email: string;
    name: string;
    password: string;
    licenseNumber: string;
    phone?: string;
    busId?: string | null;
    routeId?: string | null;
  },
  request?: Request,
) {
  if (input.busId) {
    const bus = await prisma.bus.findUnique({ where: { id: input.busId } });
    if (!bus) throw badRequest("Bus tidak ditemukan.");
  }

  const passwordHash = await hashPassword(input.password);
  const role = await prisma.role.findUnique({ where: { name: "DRIVER" } });
  if (!role) throw badRequest("Peran DRIVER belum tersedia di basis data.");

  const driver = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: input.email.toLowerCase(),
        name: input.name,
        phone: input.phone ?? null,
        passwordHash,
        roleId: role.id,
        isDemoAccount: true,
      },
    });

    const created = await tx.driver.create({
      data: {
        userId: user.id,
        licenseNumber: input.licenseNumber,
        phone: input.phone ?? null,
        hiredAt: new Date(),
      },
    });

    await assignDriver(tx, created.id, input.busId ?? null, input.routeId ?? null, actor.id);
    return created;
  });

  await notifyUser(driver.userId, {
    kind: "ACCOUNT_UPDATED",
    title: "Akun pengemudi dibuat",
    body: "Akun portal pengemudi Anda telah dibuat administrator operasional.",
    entityType: "Driver",
    entityId: driver.id,
  });

  await recordAudit({
    actor,
    action: "DRIVER_CREATED",
    entityType: "Driver",
    entityId: driver.id,
    metadata: { email: input.email, busId: input.busId ?? null },
    request,
  });

  return getDriverById(driver.id);
}

/** Edit profile, rotate password, activate/deactivate, reassign bus and route. */
export async function updateDriver(
  actor: AuthUser,
  driverId: string,
  input: {
    name?: string;
    email?: string;
    phone?: string | null;
    licenseNumber?: string;
    active?: boolean;
    busId?: string | null;
    routeId?: string | null;
    password?: string;
  },
  request?: Request,
) {
  const driver = await prisma.driver.findUnique({ where: { id: driverId } });
  if (!driver) throw notFound("Pengemudi tidak ditemukan.");

  if (input.busId) {
    const bus = await prisma.bus.findUnique({ where: { id: input.busId } });
    if (!bus) throw badRequest("Bus tidak ditemukan.");
  }

  const passwordHash = input.password ? await hashPassword(input.password) : undefined;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: driver.userId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.email !== undefined ? { email: input.email.toLowerCase() } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
        ...(passwordHash ? { passwordHash } : {}),
      },
    });

    await tx.driver.update({
      where: { id: driverId },
      data: {
        ...(input.licenseNumber !== undefined ? { licenseNumber: input.licenseNumber } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
      },
    });

    if (input.busId !== undefined) {
      const assignment = await assignDriver(
        tx,
        driverId,
        input.busId,
        input.routeId ?? null,
        actor.id,
      );

      if (assignment) {
        await notifyUser(driver.userId, {
          kind: "ACCOUNT_UPDATED",
          title: "Penugasan operasional diperbarui",
          body: "Administrator menetapkan penugasan bus atau rute baru untuk Anda.",
          entityType: "DriverAssignment",
          entityId: assignment.id,
        });
      }
    } else if (input.routeId !== undefined) {
      await tx.driverAssignment.updateMany({
        where: { driverId, active: true },
        data: { routeId: input.routeId },
      });
    }
  });

  await recordAudit({
    actor,
    action: "DRIVER_UPDATED",
    entityType: "Driver",
    entityId: driverId,
    metadata: { fields: Object.keys(input), passwordRotated: Boolean(passwordHash) },
    request,
  });

  return getDriverById(driverId);
}

/** Activity feed for one driver (admin view). */
export async function getDriverActivity(driverId: string, limit = 50) {
  const driver = await prisma.driver.findUnique({
    where: { id: driverId },
    select: { id: true, userId: true, user: { select: { name: true } } },
  });

  if (!driver) throw notFound("Pengemudi tidak ditemukan.");

  const [statusLogs, assignments, incidents] = await Promise.all([
    prisma.busStatusLog.findMany({
      where: { driverId },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: { bus: { select: { fleetNumber: true } } },
    }),
    prisma.driverAssignment.findMany({
      where: { driverId },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        bus: { select: { fleetNumber: true } },
        route: { select: { shortName: true } },
      },
    }),
    prisma.incident.findMany({
      where: { driverId },
      orderBy: { occurredAt: "desc" },
      take: limit,
      select: { id: true, code: true, category: true, status: true, occurredAt: true, description: true },
    }),
  ]);

  const items = [
    ...statusLogs.map((log) => ({
      id: `status-${log.id}`,
      kind: "STATUS" as const,
      at: log.createdAt.toISOString(),
      title: `${log.bus.fleetNumber}: status dilaporkan`,
      detail: log.note ?? log.facilityName ?? "Tanpa catatan.",
    })),
    ...assignments.flatMap((assignment) =>
      assignment.startedAt
        ? [
            {
              id: `shift-${assignment.id}`,
              kind: "SHIFT" as const,
              at: assignment.startedAt.toISOString(),
              title: `Shift · ${assignment.bus.fleetNumber}${assignment.route ? ` (${assignment.route.shortName})` : ""}`,
              detail: assignment.endedAt
                ? `Berakhir ${assignment.endedAt.toISOString()}`
                : "Sedang berjalan atau belum ditutup.",
            },
          ]
        : [],
    ),
    ...incidents.map((incident) => ({
      id: `incident-${incident.id}`,
      kind: "INCIDENT" as const,
      at: incident.occurredAt.toISOString(),
      title: `${incident.code} · ${incident.category}`,
      detail: `${incident.status} — ${incident.description.slice(0, 120)}`,
    })),
  ];

  return {
    driverName: driver.user.name,
    items: items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, limit),
  };
}

/** Active administrators, used for the incident supervisor picker. */
export async function listSupervisors() {
  const users = await prisma.user.findMany({
    where: { active: true, role: { name: "ADMIN" } },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });

  return users;
}