import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAuth } from "@/lib/auth/guard";
import { createBus } from "@/lib/services/ops/bus-admin";
import { listBusOptions } from "@/lib/services/ops/fleet";
import { busCreateSchema } from "@/lib/validators/ops";

export const dynamic = "force-dynamic";

/** GET /api/admin/buses — bus picker options. */
export async function GET() {
  try {
    await requireAuth(["ADMIN"]);
    const buses = await listBusOptions();
    return jsonPrivate(buses);
  } catch (error) {
    return jsonError(error);
  }
}

/** POST /api/admin/buses — register a new bus. */
export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "admin:bus-create", 20, 60_000);

    const actor = await requireAuth(["ADMIN"]);
    const input = busCreateSchema.parse(await request.json());
    const detail = await createBus(actor, input, request);

    return jsonPrivate(detail);
  } catch (error) {
    return jsonError(error);
  }
}