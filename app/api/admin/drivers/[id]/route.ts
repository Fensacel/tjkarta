import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/guard";
import {
  getDriverActivity,
  getDriverById,
  updateDriver,
} from "@/lib/services/ops/drivers-admin";
import { driverUpdateSchema } from "@/lib/validators/ops";

export const dynamic = "force-dynamic";

/** GET /api/admin/drivers/[id] — profile plus activity history. */
export async function GET(_request: NextRequest, context: { params: { id: string } }) {
  try {
    await requireAuth(["ADMIN"]);

    const [driver, activity] = await Promise.all([
      getDriverById(context.params.id),
      getDriverActivity(context.params.id),
    ]);

    return jsonPrivate({ driver, activity: activity.items });
  } catch (error) {
    return jsonError(error);
  }
}

/** PATCH /api/admin/drivers/[id] — edit profile, assignments and status. */
export async function PATCH(request: NextRequest, context: { params: { id: string } }) {
  try {
    const actor = await requireAuth(["ADMIN"]);
    const input = driverUpdateSchema.parse(await request.json());
    const driver = await updateDriver(actor, context.params.id, input, request);

    return jsonPrivate(driver);
  } catch (error) {
    return jsonError(error);
  }
}