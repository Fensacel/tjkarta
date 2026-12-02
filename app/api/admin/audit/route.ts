import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/guard";
import { listAuditRows } from "@/lib/services/ops/stats";
import { listQuerySchema } from "@/lib/validators/ops";

export const dynamic = "force-dynamic";

/** GET /api/admin/audit — audit trail of sensitive operations. */
export async function GET(request: NextRequest) {
  try {
    await requireAuth(["ADMIN"]);

    const query = listQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries()),
    );
    const page = await listAuditRows(query);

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