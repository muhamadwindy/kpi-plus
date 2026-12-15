"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { COMPANY_TAG } from "@/lib/company";
import { resetDemo } from "@/lib/demo-reset";
import { limitMessage, rateLimit } from "@/lib/rate-limit";
import { requireRole } from "@/lib/viewer";

export async function resetDemoAction(): Promise<{ error?: string }> {
  const { user } = await requireRole("admin");
  const limit = await rateLimit("resetDemo", "global");
  if (!limit.ok) return { error: limitMessage(limit.retryAfter) };

  try {
    await resetDemo(user.id, "admin");
  } catch (err) {
    console.error("resetDemoAction", err);
    return { error: "Reset gagal. Data lama tidak berubah." };
  }
  updateTag(COMPANY_TAG);
  // Sesi sudah terhapus oleh reset.
  redirect("/login");
}
