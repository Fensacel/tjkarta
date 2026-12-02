import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/guard";
import { listNotifications, markNotificationsRead } from "@/lib/services/ops/notifications";

export const dynamic = "force-dynamic";

/** GET /api/notifications — feed for the signed-in account (polled by the UI). */
export async function GET() {
  try {
    const actor = await requireAuth();
    const feed = await listNotifications(actor.id);
    return jsonPrivate(feed);
  } catch (error) {
    return jsonError(error);
  }
}

/** POST /api/notifications — mark one notification (or all) as read. */
export async function POST(request: NextRequest) {
  try {
    const actor = await requireAuth();
    const body = (await request.json().catch(() => ({}))) as { id?: string };
    const updated = await markNotificationsRead(actor.id, body.id ?? null);
    const feed = await listNotifications(actor.id);
    return jsonPrivate({ updated, ...feed });
  } catch (error) {
    return jsonError(error);
  }
}