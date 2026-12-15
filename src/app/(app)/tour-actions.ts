"use server";

import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";

/** Tandai tur sudah dilihat (selesai atau dilewati), supaya tidak muncul lagi. */
export async function completeTourAction() {
  const { user } = await requireSession();
  await db.userPrefs.upsert({
    where: { userId: user.id },
    create: { userId: user.id, tourCompleted: true },
    update: { tourCompleted: true },
  });
}
