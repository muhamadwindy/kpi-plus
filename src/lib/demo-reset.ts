import "server-only";
import path from "node:path";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/db/queries/audit";
import { runSeed } from "@/lib/db/seed";

/** Folder CSV seed. Ikut dibundel ke fungsi server lewat outputFileTracingIncludes di next.config. */
export const SEED_DIR = path.join(process.cwd(), "seed");

/**
 * Kosongkan semua data lalu jalankan seed ulang dalam satu transaksi: bila gagal, data lama tetap utuh.
 * Semua sesi ikut terhapus, jadi semua pengguna (termasuk yang menekan tombol) harus masuk lagi.
 */
export async function resetDemo(actorId: string | null, source: "admin" | "cron") {
  const started = Date.now();
  await db.$transaction(
    async (tx) => {
      await runSeed(tx, SEED_DIR);
      // ID user hasil seed deterministik, jadi pelaku masih ada setelah reset.
      const actor = actorId ? await tx.user.findUnique({ where: { id: actorId }, select: { id: true } }) : null;
      await writeAudit(tx, { actorId: actor?.id ?? null, entity: "reset-demo", entityId: source, before: null, after: { source } });
    },
    { timeout: 120_000, maxWait: 20_000 },
  );
  return { ms: Date.now() - started };
}
