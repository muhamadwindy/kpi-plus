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
    await db.transaction((tx) => runSeed(tx, path.join(process.cwd(), "seed")));
    process.stdout.write("Seed selesai.\n");
  } finally {
    await db.$client.end();
  }
}

main().catch((err) => {
  process.stderr.write(`Seed gagal: ${err instanceof Error ? err.stack : err}\n`);
  process.exit(1);
});
