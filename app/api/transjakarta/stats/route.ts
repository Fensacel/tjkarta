import { jsonError, jsonOk } from "@/lib/api/response";
import { getDatasetStats } from "@/lib/services/transjakarta";

export const dynamic = "force-dynamic";

/** GET /api/transjakarta/stats — dashboard counters derived from real data. */
export async function GET() {
  try {
    const result = await getDatasetStats();

    return jsonOk(result.stats, { attribution: result.attribution }, {
      sMaxAge: 1800,
      maxAge: 60,
      staleWhileRevalidate: 600,
    });
  } catch (error) {
    return jsonError(error);
  }
}