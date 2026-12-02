import type { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/client";
import { jsonError, jsonOk, readParam } from "@/lib/api/response";
import { LIVE_ALL_SERVICES, LIVE_MAX_LIMIT, getLiveSnapshot } from "@/lib/services/live-fleet";
import { getServiceTypes } from "@/lib/services/transjakarta";

export const dynamic = "force-dynamic";

/**
 * GET /api/transjakarta/live?service=BRT&limit=40
 *
 * Simulated fleet positions derived from the static GTFS corridors. This is a
 * demonstration feed: the source data has no GPS positions. Offsets are planned
 * for `generatedAt` so clients can animate the fleet locally between polls.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const service = readParam(searchParams, "service");
    const limit = readParam(searchParams, "limit");

    if (service && service !== LIVE_ALL_SERVICES) {
      const allowed = await getServiceTypes();
      if (!allowed.includes(service)) {
        throw new ApiError({
          code: "VALIDATION_ERROR",
          status: 400,
          message: `Jenis layanan "${service}" tidak dikenal. Pilihan: ${[
            ...allowed,
            LIVE_ALL_SERVICES,
          ].join(", ")}.`,
        });
      }
    }

    const parsedLimit = limit ? Number(limit) : undefined;
    if (parsedLimit !== undefined && (!Number.isFinite(parsedLimit) || parsedLimit < 1)) {
      throw new ApiError({
        code: "VALIDATION_ERROR",
        status: 400,
        message: `Parameter limit harus berupa angka minimal 1 (maksimal ${LIVE_MAX_LIMIT}).`,
      });
    }

    const { snapshot, attribution } = await getLiveSnapshot({
      service: service ?? undefined,
      limit: parsedLimit,
    });

    return jsonOk(
      snapshot,
      { attribution },
      { maxAge: 0, sMaxAge: 0, staleWhileRevalidate: 0 },
    );
  } catch (error) {
    return jsonError(error);
  }
}
