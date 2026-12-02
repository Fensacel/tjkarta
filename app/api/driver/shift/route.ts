import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAuth } from "@/lib/auth/guard";
import { endShift, startShift } from "@/lib/services/ops/driver";
import { shiftActionSchema } from "@/lib/validators/ops";

export const dynamic = "force-dynamic";

/** POST /api/driver/shift — start or end the current shift. */
export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "driver:shift", 20, 60_000);

    const actor = await requireAuth(["DRIVER"]);
    const input = shiftActionSchema.parse(await request.json());

    const result =
      input.action === "start"
        ? await startShift(actor, input.note, request)
        : await endShift(actor, input.note, request);

    return jsonPrivate({ action: input.action, ...result });
  } catch (error) {
    return jsonError(error);
  }
}