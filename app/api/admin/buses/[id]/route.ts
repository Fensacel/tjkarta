import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { notFound, requireAuth } from "@/lib/auth/guard";
import { updateBus } from "@/lib/services/ops/bus-admin";
import { getBusDetail } from "@/lib/services/ops/fleet";
import { busUpdateSchema } from "@/lib/validators/ops";

export const dynamic = "force-dynamic";

/** GET /api/admin/buses/[id] — bus detail with maintenance, fuel and history. */
export async function GET(_request: NextRequest, context: { params: { id: string } }) {
  try {
    await requireAuth(["ADMIN"]);

    const detail = await getBusDetail(context.params.id);
    if (!detail) throw notFound("Bus tidak ditemukan.");

    return jsonPrivate(detail);
  } catch (error) {
    return jsonError(error);
  }
}

/** PATCH /api/admin/buses/[id] — edit bus, availability and status. */
export async function PATCH(request: NextRequest, context: { params: { id: string } }) {
  try {
    const actor = await requireAuth(["ADMIN"]);
    const input = busUpdateSchema.parse(await request.json());
    const detail = await updateBus(actor, context.params.id, input, request);

    return jsonPrivate(detail);
  } catch (error) {
    return jsonError(error);
  }
}