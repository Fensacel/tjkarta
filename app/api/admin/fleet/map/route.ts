import { jsonError, jsonPrivate } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/guard";
import { GPS_STALE_MINUTES, listFleetMapPoints } from "@/lib/services/ops/fleet";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/fleet/map — last known bus positions.
 *
 * Only buses with an actually reported GPS fix are returned. Positions are
 * flagged `stale` once the fix is older than `GPS_STALE_MINUTES`.
 */
export async function GET() {
  try {
    await requireAuth(["ADMIN"]);

    const points = await listFleetMapPoints();

    return jsonPrivate(points, {
      staleThresholdMinutes: GPS_STALE_MINUTES,
      disclaimer:
        "Posisi ini adalah lokasi terakhir yang dilaporkan perangkat terautorisasi atau aplikasi pengemudi, bukan pelacakan real-time.",
    });
  } catch (error) {
    return jsonError(error);
  }
}