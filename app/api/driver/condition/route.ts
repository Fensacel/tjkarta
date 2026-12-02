import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAuth } from "@/lib/auth/guard";
import { reportVehicleCondition } from "@/lib/services/ops/driver";
import { conditionReportSchema } from "@/lib/validators/ops";

export const dynamic = "force-dynamic";

/** POST /api/driver/condition — report the vehicle condition of the assigned bus. */
export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "driver:condition", 10, 60_000);

    const actor = await requireAuth(["DRIVER"]);
    const input = conditionReportSchema.parse(await request.json());

    const result = await reportVehicleCondition(
      actor,
      {
        condition: input.condition,
        notes: input.notes,
        photoUrls: input.photoUrls,
      },
      request,
    );

    return jsonPrivate(result);
  } catch (error) {
    return jsonError(error);
  }
}