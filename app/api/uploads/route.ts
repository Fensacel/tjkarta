import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { badRequest, requireAuth } from "@/lib/auth/guard";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BYTES = 3 * 1024 * 1024; // 3 MB
const ALLOWED = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

/** Upload directory (served statically by Next.js from /public). */
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

/**
 * POST /api/uploads — multipart photo upload used by incident and breakdown
 * reports. Only images up to 3 MB are accepted and stored under /uploads.
 */
export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "uploads", 30, 60_000);
    await requireAuth(["DRIVER", "ADMIN"]);

    const form = await request.formData();
    const file = form.get("file");

    if (!(file instanceof File)) throw badRequest("Berkas foto wajib disertakan.");
    if (file.size === 0) throw badRequest("Berkas foto kosong.");
    if (file.size > MAX_BYTES) throw badRequest("Ukuran foto maksimal 3 MB.");

    const extension = ALLOWED.get(file.type);
    if (!extension) throw badRequest("Format foto harus JPEG, PNG, atau WebP.");

    const fileName = `${randomUUID()}.${extension}`;
    await mkdir(UPLOAD_DIR, { recursive: true });
    await writeFile(
      path.join(UPLOAD_DIR, fileName),
      Buffer.from(await file.arrayBuffer()),
    );

    return jsonPrivate({
      path: `/uploads/${fileName}`,
      size: file.size,
      type: file.type,
    });
  } catch (error) {
    return jsonError(error);
  }
}