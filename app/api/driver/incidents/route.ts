import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAuth } from "@/lib/auth/guard";
import { createDriverIncident, listDriverIncidents } from "@/lib/services/ops/incidents";
import { incidentCreateSchema } from "@/lib/validators/ops";

export const dynamic = "force-dynamic";

/** GET /api/driver/incidents — incident submissions from this driver. */
export async function GET() {
  try {
    const actor = await requireAuth(["DRIVER"]);
    const incidents = await listDriverIncidents(actor);
    return jsonPrivate(incidents);
  } catch (error) {
    return jsonError(error);
  }
}

/** POST /api/driver/incidents — submit a new incident report. */
export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "driver:incident", 10, 60_000);

    const actor = await requireAuth(["DRIVER"]);
    const input = incidentCreateSchema.parse(await request.json());

    const incident = await createDriverIncident(
      actor,
      {
        category: input.category,
        description: input.description,
        severity: input.severity,
        occurredAt: input.occurredAt,
        latitude: input.latitude,
        longitude: input.longitude,
        routeId: input.routeId,
        photoUrls: input.photoUrls,
        estimatedDurationMinutes: input.estimatedDurationMinutes,
      },
      request,
    );

    return jsonPrivate(incident);
  } catch (error) {
    return jsonError(error);
  }
}