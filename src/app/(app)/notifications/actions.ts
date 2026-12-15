"use server";

import { z } from "zod";
import { markAllNotificationsRead, markNotificationRead } from "@/lib/db/queries/notifications";
import { requireSession } from "@/lib/session";

const idSchema = z.number().int().positive();

export async function markNotificationReadAction(id: number) {
  const { user } = await requireSession();
  await markNotificationRead(user.id, idSchema.parse(id));
}

export async function markAllNotificationsReadAction() {
  const { user } = await requireSession();
  await markAllNotificationsRead(user.id);
}
