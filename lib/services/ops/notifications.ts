import type { NotificationKind, Prisma, RoleName } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

interface NotifyInput {
  kind: NotificationKind;
  title: string;
  body: string;
  entityType?: string;
  entityId?: string;
  metadata?: Prisma.InputJsonValue;
}

/**
 * In-app notifications are persisted rows, never fabricated client side.
 * Role-targeted notifications are fanned out to each active user so read state
 * stays per-account.
 */
export async function notifyUser(userId: string, input: NotifyInput): Promise<void> {
  try {
    await prisma.notification.create({ data: { ...input, userId } });
  } catch (error) {
    console.error("[notifications] gagal membuat notifikasi", error);
  }
}

export async function notifyRole(role: RoleName, input: NotifyInput): Promise<void> {
  try {
    const users = await prisma.user.findMany({
      where: { active: true, role: { name: role } },
      select: { id: true },
    });

    if (users.length === 0) return;

    await prisma.notification.createMany({
      data: users.map((user) => ({ ...input, userId: user.id })),
    });
  } catch (error) {
    console.error("[notifications] gagal membuat notifikasi peran", error);
  }
}

export function notifyAdmins(input: NotifyInput): Promise<void> {
  return notifyRole("ADMIN", input);
}

export interface NotificationFeedItem {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  entityType: string | null;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
}

/** Latest notifications for one account plus the unread counter. */
export async function listNotifications(userId: string, limit = 30) {
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
    }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);

  return {
    items: items.map<NotificationFeedItem>((item) => ({
      id: item.id,
      kind: item.kind,
      title: item.title,
      body: item.body,
      entityType: item.entityType,
      entityId: item.entityId,
      readAt: item.readAt?.toISOString() ?? null,
      createdAt: item.createdAt.toISOString(),
    })),
    unread,
  };
}

/** Mark one notification (or the whole feed) as read. */
export async function markNotificationsRead(userId: string, id?: string | null) {
  const result = await prisma.notification.updateMany({
    where: { userId, readAt: null, ...(id ? { id } : {}) },
    data: { readAt: new Date() },
  });

  return result.count;
}