import type { Db } from "@/lib/db/types";

export type NewNotification = { userId: string | null; title: string; body?: string; link?: string };

/** Simpan notifikasi; penerima tanpa akun login dilewati. */
export async function notify(db: Db, items: NewNotification[]) {
  const data = items
    .filter((n): n is NewNotification & { userId: string } => Boolean(n.userId))
    .map((n) => ({ userId: n.userId, title: n.title, body: n.body ?? null, link: n.link ?? null }));
  if (data.length) await db.notification.createMany({ data });
}
