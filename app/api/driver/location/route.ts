import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAuth } from "@/lib/auth/guard";
import { pingBusLocation } from "@/lib/services/ops/driver";
import { locationPingSchema } from "@/lib/validators/ops";

export const dynamic = "force-dynamic";

/**
 * POST /api/driver/location — record a GPS fix for the assigned bus.
 * Only the last received coordinates are stored; nothing is simulated.
 */
export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "driver:location", 60, 60_000);

    const actor = await requireAuth(["DRIVER"]);
    const input = locationPingSchema.parse(await request.json());

    const result = await pingBusLocation(actor, input);
    return jsonPrivate(result);
  } catch (error) {
    return jsonError(error);
  }
}