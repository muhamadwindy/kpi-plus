import { notifications } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";

export type NewNotification = { userId: string | null; title: string; body?: string; link?: string };

/** Simpan notifikasi; penerima tanpa akun login dilewati. */
export async function notify(db: Db, items: NewNotification[]) {
  const rows = items
    .filter((n): n is NewNotification & { userId: string } => Boolean(n.userId))
    .map((n) => ({ userId: n.userId, title: n.title, body: n.body ?? null, link: n.link ?? null }));
  if (rows.length) await db.insert(notifications).values(rows);
}
