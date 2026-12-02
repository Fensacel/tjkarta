import type { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/client";
import { jsonError, jsonOk, readParam } from "@/lib/api/response";
import { getNearbyStops } from "@/lib/services/transjakarta";

export const dynamic = "force-dynamic";

/** GET /api/transjakarta/stops/nearby?lat=&lng=&radius=&limit= */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const lat = readParam(searchParams, "lat");
    const lng = readParam(searchParams, "lng");

    if (!lat || !lng) {
      throw new ApiError({
        code: "VALIDATION_ERROR",
        status: 400,
        message: "Parameter lat dan lng wajib diisi.",
      });
    }

    const radius = readParam(searchParams, "radius");
    const limit = readParam(searchParams, "limit");

    const result = await getNearbyStops({
      lat: Number(lat),
      lng: Number(lng),
      radius: radius ? Number(radius) : 1000,
      limit: limit ? Number(limit) : 20,
    });

    return jsonOk(result.items, { attribution: result.attribution });
  } catch (error) {
    return jsonError(error);
  }
}