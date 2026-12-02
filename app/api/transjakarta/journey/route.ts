import type { NextRequest } from "next/server";
import { z } from "zod";
import { ApiError } from "@/lib/api/client";
import { jsonError, jsonOk, readParam } from "@/lib/api/response";
import { planJourney } from "@/lib/services/journey-planner";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  from: z.string().trim().min(1),
  to: z.string().trim().min(1),
});

/** GET /api/transjakarta/journey?from=STOP_ID&to=STOP_ID */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const from = readParam(searchParams, "from");
    const to = readParam(searchParams, "to");

    const parsed = querySchema.safeParse({ from: from ?? "", to: to ?? "" });
    if (!parsed.success) {
      throw new ApiError({
        code: "VALIDATION_ERROR",
        status: 400,
        message: "Parameter from dan to wajib diisi dengan ID halte.",
      });
    }

    const result = await planJourney(parsed.data.from, parsed.data.to);

    return jsonOk(result, undefined, {
      sMaxAge: 300,
      maxAge: 0,
      staleWhileRevalidate: 600,
    });
  } catch (error) {
    return jsonError(error);
  }
}