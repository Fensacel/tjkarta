import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAuth } from "@/lib/auth/guard";
import { applyBusStatus } from "@/lib/services/ops/driver";
import { busStatusUpdateSchema } from "@/lib/validators/ops";

export const dynamic = "force-dynamic";

/**
 * POST /api/driver/status — report a new operational status for the bus
 * assigned to the signed-in driver. The bus is taken from the session, so a
 * driver can never change a bus they are not assigned to.
 */
export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "driver:status", 30, 60_000);

    const actor = await requireAuth(["DRIVER"]);
    const input = busStatusUpdateSchema.parse(await request.json());

    const result = await applyBusStatus(
      actor,
      {
        status: input.status,
        note: input.note,
        latitude: input.latitude,
        longitude: input.longitude,
        facilityName: input.facilityName,
        startedAt: input.startedAt ?? null,
        estimatedCompletionAt: input.estimatedCompletionAt ?? null,
        photoUrls: input.photoUrls,
        publicVisible: input.publicVisible,
      },
      request,
    );

    return jsonPrivate(result);
  } catch (error) {
    return jsonError(error);
  }
}