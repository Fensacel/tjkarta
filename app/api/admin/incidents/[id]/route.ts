import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAuth } from "@/lib/auth/guard";
import { applyIncidentUpdate } from "@/lib/services/ops/incident-admin";
import { getIncidentDetail } from "@/lib/services/ops/incidents";
import { incidentAdminUpdateSchema } from "@/lib/validators/ops";

export const dynamic = "force-dynamic";

/** GET /api/admin/incidents/[id] — full detail with update history. */
export async function GET(_request: NextRequest, context: { params: { id: string } }) {
  try {
    await requireAuth(["ADMIN"]);
    const detail = await getIncidentDetail(context.params.id);
    return jsonPrivate(detail);
  } catch (error) {
    return jsonError(error);
  }
}

/** PATCH /api/admin/incidents/[id] — verify, reject, reassign or resolve. */
export async function PATCH(request: NextRequest, context: { params: { id: string } }) {
  try {
    enforceRateLimit(request, "admin:incident-update", 60, 60_000);

    const actor = await requireAuth(["ADMIN"]);
    const input = incidentAdminUpdateSchema.parse(await request.json());
    const detail = await applyIncidentUpdate(actor, context.params.id, input, request);

    return jsonPrivate(detail);
  } catch (error) {
    return jsonError(error);
  }
}