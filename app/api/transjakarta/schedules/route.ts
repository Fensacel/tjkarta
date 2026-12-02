import type { NextRequest } from "next/server";
import { jsonError, jsonOk, readParam } from "@/lib/api/response";
import { listSchedules } from "@/lib/services/transjakarta";

export const dynamic = "force-dynamic";

/** GET /api/transjakarta/schedules?rute=&page=&per_page= */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const pageParam = readParam(searchParams, "page");
    const perPageParam = readParam(searchParams, "per_page");

    const result = await listSchedules({
      rute: readParam(searchParams, "rute") ?? undefined,
      page: pageParam ? Number(pageParam) : 1,
      per_page: perPageParam ? Number(perPageParam) : 100,
    });

    return jsonOk(result.items, result.meta);
  } catch (error) {
    return jsonError(error);
  }
}