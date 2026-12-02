import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAuth } from "@/lib/auth/guard";
import { createMaintenance, listMaintenance, updateMaintenance } from "@/lib/services/ops/maintenance";
import { listQuerySchema, maintenanceCreateSchema, maintenanceUpdateSchema } from "@/lib/validators/ops";

export const dynamic = "force-dynamic";

/** GET /api/admin/maintenance — maintenance and repair records. */
export async function GET(request: NextRequest) {
  try {
    await requireAuth(["ADMIN"]);

    const query = listQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries()),
    );
    const page = await listMaintenance(query);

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

/** POST /api/admin/maintenance — schedule or log a maintenance job. */
export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "admin:maintenance", 30, 60_000);

    const actor = await requireAuth(["ADMIN"]);
    const input = maintenanceCreateSchema.parse(await request.json());
    const record = await createMaintenance(actor, input, request);

    return jsonPrivate(record);
  } catch (error) {
    return jsonError(error);
  }
}

/** PATCH /api/admin/maintenance — progress an existing record. */
export async function PATCH(request: NextRequest) {
  try {
    const actor = await requireAuth(["ADMIN"]);
    const input = maintenanceUpdateSchema.parse(await request.json());
    const record = await updateMaintenance(actor, input, request);

    return jsonPrivate(record);
  } catch (error) {
    return jsonError(error);
  }
}