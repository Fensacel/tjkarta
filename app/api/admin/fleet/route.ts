import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/guard";
import { listFleetRows } from "@/lib/services/ops/fleet";
import { listQuerySchema } from "@/lib/validators/ops";

export const dynamic = "force-dynamic";

/** GET /api/admin/fleet — fleet monitoring table with filters and sorting. */
export async function GET(request: NextRequest) {
  try {
    await requireAuth(["ADMIN"]);

    const params = Object.fromEntries(request.nextUrl.searchParams.entries());
    const query = listQuerySchema.parse(params);
    const page = await listFleetRows(query);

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