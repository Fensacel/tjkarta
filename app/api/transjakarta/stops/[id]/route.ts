import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/response";
import { getStop } from "@/lib/services/transjakarta";
import { idParamSchema } from "@/lib/validators/transjakarta";

export const dynamic = "force-dynamic";

/** GET /api/transjakarta/stops/:id */
export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const id = idParamSchema.parse(params.id);
    const stop = await getStop(decodeURIComponent(id));

    return jsonOk(stop, undefined, { sMaxAge: 1800, maxAge: 120 });
  } catch (error) {
    return jsonError(error);
  }
}