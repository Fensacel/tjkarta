import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { IncidentCategory, IncidentSeverity, IncidentStatus } from "@/types/ops";

/**
 * Passenger-facing incident feed.
 *
 * Hard rules:
 * - only incidents an administrator marked `publicVisible`
 * - only statuses that have been verified or are being handled
 * - never driver names, reporter identities or internal notes
 */
export async function listPublicIncidents(routeId?: string | null, limit = 20) {
  const incidents = await prisma.incident.findMany({
    where: {
      publicVisible: true,
      status: { in: ["VERIFIED", "IN_PROGRESS", "RESOLVED"] },
      ...(routeId
        ? {
            OR: [
              { routeId },
              { routes: { some: { id: routeId } } },
            ] satisfies Prisma.IncidentWhereInput[],
          }
        : {}),
    },
    orderBy: { occurredAt: "desc" },
    take: limit,
    include: {
      primaryRoute: { select: { id: true, shortName: true, longName: true } },
      routes: { select: { id: true } },
    },
  });

  const cutoff = Date.now() - 1000 * 60 * 60 * 24;

  return incidents
    .filter((incident) => {
      if (incident.status !== "RESOLVED") return true;
      const resolvedAt = incident.resolvedAt?.getTime() ?? incident.updatedAt.getTime();
      return resolvedAt >= cutoff;
    })
    .map((incident) => ({
      id: incident.id,
      code: incident.code,
      category: incident.category as IncidentCategory,
      severity: (incident.verifiedSeverity ?? incident.severity) as IncidentSeverity,
      status: incident.status as IncidentStatus,
      description: incident.description,
      occurredAt: incident.occurredAt.toISOString(),
      updatedAt: incident.updatedAt.toISOString(),
      resolvedAt: incident.resolvedAt?.toISOString() ?? null,
      estimatedDurationMinutes: incident.estimatedDurationMinutes,
      routeLabel: incident.primaryRoute
        ? `${incident.primaryRoute.shortName} · ${incident.primaryRoute.longName}`
        : null,
      // Road-level disruptions are public information; the reporter's location
      // is only published when the report actually carried one.
      latitude: incident.latitude,
      longitude: incident.longitude,
      isRouteSpecific: Boolean(
        routeId &&
          (incident.routeId === routeId ||
            incident.routes.some((route) => route.id === routeId)),
      ),
    }));
}

/**
 * Passenger-facing fleet status list. Only buses whose operator flagged the
 * status as publicly visible are returned, and the coordinates are the last
 * received GPS fix - never a live position.
 */
export async function listPublicFleet(limit = 60) {
  const buses = await prisma.bus.findMany({
    where: { active: true, isPublicStatus: true },
    orderBy: { fleetNumber: "asc" },
    take: limit,
    include: {
      assignments: {
        where: { active: true },
        take: 1,
        include: { route: { select: { shortName: true, longName: true } } },
      },
    },
  });

  return buses.map((bus) => ({
    id: bus.id,
    fleetNumber: bus.fleetNumber,
    busType: bus.busType,
    status: bus.status,
    statusUpdatedAt: bus.statusUpdatedAt.toISOString(),
    statusNote: bus.statusNote,
    routeLabel: bus.assignments[0]?.route
      ? `${bus.assignments[0].route.shortName} · ${bus.assignments[0].route.longName}`
      : null,
    latitude: bus.lastLatitude,
    longitude: bus.lastLongitude,
    lastLocationAt: bus.lastLocationAt?.toISOString() ?? null,
  }));
}

/** Locate the operations route row that mirrors a GTFS route_id. */
export async function findRouteByGtfsId(gtfsRouteId: string) {
  return prisma.route.findFirst({
    where: { routeId: gtfsRouteId },
    select: { id: true, routeId: true, shortName: true, longName: true },
  });
}