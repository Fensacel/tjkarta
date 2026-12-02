import { jsonError, jsonOk } from "@/lib/api/response";
import { listFares } from "@/lib/services/transjakarta";

export const dynamic = "force-dynamic";

/** GET /api/transjakarta/fares */
export async function GET() {
  try {
    const result = await listFares();

    return jsonOk(result.items, { attribution: result.attribution }, {
      sMaxAge: 3600,
      maxAge: 300,
      staleWhileRevalidate: 600,
    });
  } catch (error) {
    return jsonError(error);
  }
}