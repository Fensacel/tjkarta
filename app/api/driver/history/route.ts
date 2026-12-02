import { jsonError, jsonPrivate } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/guard";
import { getDriverHistory } from "@/lib/services/ops/driver-overview";

export const dynamic = "force-dynamic";

/** GET /api/driver/history — status reports, shifts, incidents and conditions. */
export async function GET() {
  try {
    const actor = await requireAuth(["DRIVER"]);
    const items = await getDriverHistory(actor);
    return jsonPrivate(items);
  } catch (error) {
    return jsonError(error);
  }
}