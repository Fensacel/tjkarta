import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { findRouteByGtfsId, listPublicIncidents } from "@/lib/services/ops/public-info";

export const dynamic = "force-dynamic";

/**
 * GET /api/public/incidents — verified, publicly visible incidents.
 *
 * `routeId` accepts the operations route id, `routeGtfsId` accepts the GTFS
 * `route_id` used by the timetable pages. Anonymous access; personal and
 * internal data is never included.
 */
export async function GET(request: NextRequest) {
  try {
    let routeId = request.nextUrl.searchParams.get("routeId");
    const gtfsRouteId = request.nextUrl.searchParams.get("routeGtfsId");

    if (!routeId && gtfsRouteId) {
      const opsRoute = await findRouteByGtfsId(gtfsRouteId);
      // Unknown GTFS id resolves to a sentinel that matches nothing, so a route
      // page never shows incidents from unrelated corridors.
      routeId = opsRoute?.id ?? "__unmapped-route__";
    }

    const incidents = await listPublicIncidents(routeId);

    return jsonPrivate(incidents, {
      disclaimer:
        "Informasi ini berasal dari laporan operasional yang telah diverifikasi dan hanya menampilkan data publik.",
    });
  } catch (error) {
    return jsonError(error);
  }
}