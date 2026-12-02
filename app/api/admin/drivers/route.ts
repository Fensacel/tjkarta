import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAuth } from "@/lib/auth/guard";
import { createDriver, listDrivers } from "@/lib/services/ops/drivers-admin";
import { driverCreateSchema, listQuerySchema } from "@/lib/validators/ops";

export const dynamic = "force-dynamic";

/** GET /api/admin/drivers — driver roster. */
export async function GET(request: NextRequest) {
  try {
    await requireAuth(["ADMIN"]);

    const query = listQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries()),
    );
    const page = await listDrivers(query);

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

/** POST /api/admin/drivers — create a driver account and profile. */
export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "admin:driver-create", 20, 60_000);

    const actor = await requireAuth(["ADMIN"]);
    const input = driverCreateSchema.parse(await request.json());
    const driver = await createDriver(actor, input, request);

    return jsonPrivate(driver);
  } catch (error) {
    return jsonError(error);
  }
}