import { config } from "dotenv";
import path from "node:path";

config({ path: ".env.local" });
config();

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL belum diisi di .env.local");
  const { db } = await import("@/lib/db");
  const { runSeed } = await import("@/lib/db/seed");
  try {
    // Satu transaksi: kalau gagal di tengah, data lama tidak hilang.
    // Batas waktu dinaikkan dari bawaan 5 detik karena seed menyisipkan ratusan baris lewat jaringan.
    await db.$transaction((tx) => runSeed(tx, path.join(process.cwd(), "seed")), { timeout: 120_000, maxWait: 20_000 });
    process.stdout.write("Seed selesai.\n");
  } finally {
    await db.$disconnect();
  }
}

main().catch((err) => {
  process.stderr.write(`Seed gagal: ${err instanceof Error ? err.stack : err}\n`);
  process.exit(1);
});
