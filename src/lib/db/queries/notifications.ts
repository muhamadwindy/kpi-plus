import { db } from "@/lib/db";

export async function listNotifications(userId: string, limit = 10) {
  const [items, unread] = await Promise.all([
    db.notification.findMany({
      select: { id: true, title: true, body: true, link: true, readAt: true, createdAt: true },
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
    }),
    db.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { items, unread };
}

/** Hanya menandai milik user sendiri; id milik orang lain diabaikan. */
export async function markNotificationRead(userId: string, id: number) {
  await db.notification.updateMany({ where: { id, userId, readAt: null }, data: { readAt: new Date() } });
}

export async function markAllNotificationsRead(userId: string) {
  await db.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
}

export type NotificationList = Awaited<ReturnType<typeof listNotifications>>;
