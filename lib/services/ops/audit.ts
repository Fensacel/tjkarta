import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AuthUser } from "@/lib/auth/guard";

interface AuditInput {
  actor?: AuthUser | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
  request?: Request;
}

/**
 * Append-only audit trail for sensitive operations (status changes, incident
 * verification, account and fleet administration). Audit failures are logged
 * but never break the calling action.
 */
export async function recordAudit({
  actor,
  action,
  entityType,
  entityId,
  metadata,
  request,
}: AuditInput): Promise<void> {
  try {
    const forwarded = request?.headers.get("x-forwarded-for");

    await prisma.auditLog.create({
      data: {
        actorUserId: actor?.id ?? null,
        actorRole: actor?.role ?? null,
        action,
        entityType,
        entityId: entityId ?? null,
        metadata,
        ipAddress: forwarded?.split(",")[0]?.trim() ?? null,
        userAgent: request?.headers.get("user-agent") ?? null,
      },
    });
  } catch (error) {
    console.error("[audit] gagal menulis log", error);
  }
}