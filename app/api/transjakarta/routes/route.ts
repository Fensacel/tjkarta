import type { NextRequest } from "next/server";
import { jsonError, jsonOk, readParam } from "@/lib/api/response";
import { listRoutes } from "@/lib/services/transjakarta";

export const dynamic = "force-dynamic";

/** GET /api/transjakarta/routes?q=&page=&per_page= */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const perPageParam = readParam(searchParams, "per_page");
    const pageParam = readParam(searchParams, "page");

    const result = await listRoutes({
      q: readParam(searchParams, "q") ?? undefined,
      page: pageParam ? Number(pageParam) : 1,
      per_page: perPageParam ? Number(perPageParam) : 20,
    });

    return jsonOk(result.items, result.meta);
  } catch (error) {
    return jsonError(error);
  }
}