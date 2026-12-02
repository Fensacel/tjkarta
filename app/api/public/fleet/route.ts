import { jsonError, jsonPrivate } from "@/lib/api/response";
import { listPublicFleet } from "@/lib/services/ops/public-info";

export const dynamic = "force-dynamic";

/**
 * GET /api/public/fleet — operational status of buses flagged for public view.
 * Coordinates, when present, are the last reported GPS fix.
 */
export async function GET() {
  try {
    const fleet = await listPublicFleet();

    return jsonPrivate(fleet, {
      disclaimer:
        "Data armada ini adalah catatan demonstrasi operasional, bukan data resmi armada TransJakarta. Lokasi yang ditampilkan adalah posisi terakhir yang dilaporkan, bukan pelacakan langsung.",
    });
  } catch (error) {
    return jsonError(error);
  }
}