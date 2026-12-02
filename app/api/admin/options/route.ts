import { jsonError, jsonPrivate } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/guard";
import { listBusOptions, listRouteOptions } from "@/lib/services/ops/fleet";
import { listSupervisors } from "@/lib/services/ops/drivers-admin";

export const dynamic = "force-dynamic";

/** GET /api/admin/options — pickers for buses, routes and supervisors. */
export async function GET() {
  try {
    await requireAuth(["ADMIN"]);

    const [buses, routes, supervisors] = await Promise.all([
      listBusOptions(),
      listRouteOptions(),
      listSupervisors(),
    ]);

    return jsonPrivate({ buses, routes, supervisors });
  } catch (error) {
    return jsonError(error);
  }
}