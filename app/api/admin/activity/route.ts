import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/guard";
import { listActivityFeed } from "@/lib/services/ops/activity";
import { activityQuerySchema } from "@/lib/validators/ops";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/activity — merged fleet activity feed.
 *
 * Every row is read from an operational record (bus status report, incident,
 * maintenance record or refuelling/charging log). No positions, ETAs or events
 * are fabricated: the platform has no authorised vehicle telemetry feed.
 */
export async function GET(request: NextRequest) {
  try {
    await requireAuth(["ADMIN"]);

    const params = Object.fromEntries(request.nextUrl.searchParams.entries());
    const query = activityQuerySchema.parse(params);
    const page = await listActivityFeed({
      q: query.q,
      type: query.type,
      sort: query.sort,
      dir: query.dir,
      page: query.page,
      perPage: query.perPage,
    });

    return jsonPrivate(page.items, {
      total: page.total,
      page: page.page,
      perPage: page.perPage,
      totalPages: page.totalPages,
    });
  } catch (error) {
    return jsonError(error);
  }
}
