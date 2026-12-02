import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { getAuthUser } from "@/lib/auth/guard";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/token";
import { recordAudit } from "@/lib/services/ops/audit";

export const dynamic = "force-dynamic";

/** POST /api/auth/logout — clears the session cookie. */
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthUser();

    if (user) {
      await recordAudit({
        actor: user,
        action: "AUTH_LOGOUT",
        entityType: "User",
        entityId: user.id,
        request,
      });
    }

    const response = jsonPrivate({ loggedOut: true });
    response.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(0));
    return response;
  } catch (error) {
    return jsonError(error);
  }
}