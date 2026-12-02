import { jsonError, jsonPrivate } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/guard";
import { getDriverOverview } from "@/lib/services/ops/driver-overview";

export const dynamic = "force-dynamic";

/** GET /api/driver/me — assignment, shift state, bus status and notices. */
export async function GET() {
  try {
    const actor = await requireAuth(["DRIVER"]);
    const overview = await getDriverOverview(actor);
    return jsonPrivate(overview);
  } catch (error) {
    return jsonError(error);
  }
}