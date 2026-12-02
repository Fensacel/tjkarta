import { jsonError, jsonPrivate } from "@/lib/api/response";
import { getAuthUser } from "@/lib/auth/guard";

export const dynamic = "force-dynamic";

/** GET /api/auth/session — current user or `null` for anonymous visitors. */
export async function GET() {
  try {
    const user = await getAuthUser();
    return jsonPrivate({ user });
  } catch (error) {
    return jsonError(error);
  }
}