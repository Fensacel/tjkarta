import { jsonError, jsonPrivate } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/guard";
import { getAdminStats, listRecentStatusLogs } from "@/lib/services/ops/stats";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/stats — dashboard counters computed live from the operations
 * database, plus the most recent fleet status reports.
 */
export async function GET() {
  try {
    await requireAuth(["ADMIN"]);

    const [stats, recentLogs] = await Promise.all([
      getAdminStats(),
      listRecentStatusLogs(8),
    ]);

    return jsonPrivate({ stats, recentLogs });
  } catch (error) {
    return jsonError(error);
  }
}