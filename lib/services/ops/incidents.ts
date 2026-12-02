import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { forbidden, notFound, type AuthUser } from "@/lib/auth/guard";
import { recordAudit } from "@/lib/services/ops/audit";
import { notifyAdmins } from "@/lib/services/ops/notifications";
import { INCIDENT_CATEGORY_LABELS, INCIDENT_SEVERITY_LABELS } from "@/lib/utils/ops-labels";
import { routeLabel } from "@/lib/services/ops/fleet";
import type { ListQuery } from "@/lib/validators/ops";

const incidentListInclude = {
  primaryBus: { select: { id: true, fleetNumber: true } },
  primaryRoute: { select: { shortName: true, longName: true } },
  driver: { select: { user: { select: { name: true } } } },
  reportedBy: { select: { name: true } },
  assignedSupervisor: { select: { name: true } },
} satisfies Prisma.IncidentInclude;

type IncidentWithRelations = Prisma.IncidentGetPayload<{ include: typeof incidentListInclude }>;

function toSummary(incident: IncidentWithRelations) {
  return {
    id: incident.id,
    code: incident.code,
    category: incident.category,
    severity: incident.severity,
    verifiedSeverity: incident.verifiedSeverity,
    status: incident.status,
    description: incident.description,
    occurredAt: incident.occurredAt.toISOString(),
    createdAt: incident.createdAt.toISOString(),
    updatedAt: incident.updatedAt.toISOString(),
    resolvedAt: incident.resolvedAt?.toISOString() ?? null,
    publicVisible: incident.publicVisible,
    busFleetNumber: incident.primaryBus?.fleetNumber ?? null,
    routeLabel: routeLabel(incident.primaryRoute),
    driverName: incident.driver?.user.name ?? null,
    reporterName: incident.reportedBy.name,
    supervisorName: incident.assignedSupervisor?.name ?? null,
    latitude: incident.latitude,
    longitude: incident.longitude,
    photoCount: incident.photoUrls.length,
    estimatedDurationMinutes: incident.estimatedDurationMinutes,
  };
}

export function buildIncidentCode(): string {
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
    now.getDate(),
  ).padStart(2, "0")}`;
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `INC-${stamp}-${suffix}`;
}

export interface IncidentCreateInput {
  category: string;
  description: string;
  severity: string;
  occurredAt: Date;
  latitude?: number;
  longitude?: number;
  routeId?: string;
  photoUrls: string[];
  estimatedDurationMinutes?: number;
}

/**
 * Driver incident submission. Driver identity and assigned bus are attached
 * server side from the session - never from the request body.
 */
export async function createDriverIncident(
  actor: AuthUser,
  input: IncidentCreateInput,
  request?: Request,
) {
  if (!actor.driverId) throw forbidden("Profil pengemudi belum aktif.");

  const incident = await prisma.$transaction(async (tx) => {
    const created = await tx.incident.create({
      data: {
        code: buildIncidentCode(),
        category: input.category as never,
        severity: input.severity as never,
        description: input.description,
        occurredAt: input.occurredAt,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        busId: actor.busId,
        routeId: input.routeId ?? null,
        driverId: actor.driverId,
        reportedById: actor.id,
        photoUrls: input.photoUrls,
        estimatedDurationMinutes: input.estimatedDurationMinutes ?? null,
        ...(actor.busId || input.routeId
          ? {
              buses: actor.busId ? { connect: { id: actor.busId } } : undefined,
              routes: input.routeId ? { connect: { id: input.routeId } } : undefined,
            }
          : {}),
      },
    });

    await tx.incidentUpdate.create({
      data: {
        incidentId: created.id,
        authorId: actor.id,
        kind: "CREATED",
        note: "Laporan dibuat melalui portal pengemudi.",
        toStatus: "REPORTED",
        internal: false,
      },
    });

    return created;
  });

  await notifyAdmins({
    kind: "INCIDENT_REPORTED",
    title: `Laporan insiden baru: ${INCIDENT_CATEGORY_LABELS[input.category as never]}`,
    body: `${incident.code} · ${INCIDENT_SEVERITY_LABELS[input.severity as never]} — ${input.description.slice(0, 160)}`,
    entityType: "Incident",
    entityId: incident.id,
  });

  await recordAudit({
    actor,
    action: "INCIDENT_REPORTED",
    entityType: "Incident",
    entityId: incident.id,
    metadata: { category: input.category, severity: input.severity, busId: actor.busId },
    request,
  });

  return {
    id: incident.id,
    code: incident.code,
    status: incident.status,
    createdAt: incident.createdAt.toISOString(),
  };
}

/** Incidents reported by the signed-in driver. */
export async function listDriverIncidents(actor: AuthUser) {
  if (!actor.driverId) throw forbidden("Profil pengemudi belum aktif.");

  const incidents = await prisma.incident.findMany({
    where: { driverId: actor.driverId },
    orderBy: { occurredAt: "desc" },
    take: 40,
    include: incidentListInclude,
  });

  return incidents.map(toSummary);
}

/** Admin incident queue with status filter, search and pagination. */
export async function listIncidentsForAdmin(query: ListQuery) {
  const where: Prisma.IncidentWhereInput = {};

  if (query.status && query.status !== "ALL") {
    where.status = query.status as never;
  }

  if (query.q) {
    where.OR = [
      { code: { contains: query.q, mode: "insensitive" } },
      { description: { contains: query.q, mode: "insensitive" } },
    ];
  }

  const [total, rows] = await Promise.all([
    prisma.incident.count({ where }),
    prisma.incident.findMany({
      where,
      include: incidentListInclude,
      orderBy: { occurredAt: "desc" },
      skip: (query.page - 1) * query.perPage,
      take: query.perPage,
    }),
  ]);

  return {
    items: rows.map(toSummary),
    total,
    page: query.page,
    perPage: query.perPage,
    totalPages: Math.max(1, Math.ceil(total / query.perPage)),
  };
}

/** Full incident detail including the complete update history. */
export async function getIncidentDetail(incidentId: string) {
  const incident = await prisma.incident.findUnique({
    where: { id: incidentId },
    include: {
      ...incidentListInclude,
      buses: { select: { id: true, fleetNumber: true } },
      routes: { select: { id: true, shortName: true, longName: true } },
      updates: {
        orderBy: { createdAt: "asc" },
        include: { author: { select: { name: true, role: { select: { name: true } } } } },
      },
    },
  });

  if (!incident) throw notFound("Insiden tidak ditemukan.");

  return {
    ...toSummary(incident),
    photoUrls: incident.photoUrls,
    resolutionNote: incident.resolutionNote,
    affectedBuses: incident.buses,
    affectedRoutes: incident.routes,
    updates: incident.updates.map((update) => ({
      id: update.id,
      kind: update.kind,
      note: update.note,
      fromStatus: update.fromStatus,
      toStatus: update.toStatus,
      fromSeverity: update.fromSeverity,
      toSeverity: update.toSeverity,
      internal: update.internal,
      authorName: update.author.name,
      authorRole: update.author.role.name,
      createdAt: update.createdAt.toISOString(),
    })),
  };
}