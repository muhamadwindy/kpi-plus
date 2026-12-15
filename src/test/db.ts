import { PGlite } from "@electric-sql/pglite";
import { PrismaPGlite } from "pglite-prisma-adapter";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@/generated/prisma/client";
import { runSeed } from "@/lib/db/seed";

export const SEED_DIR = path.join(process.cwd(), "seed");
const MIGRATIONS_DIR = path.join(process.cwd(), "prisma", "migrations");

/** Postgres in-process dengan file migrasi asli (urut nama folder) + data seed. */
export async function createTestDb() {
  const pg = new PGlite();
  const folders = readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  for (const folder of folders) {
    await pg.exec(readFileSync(path.join(MIGRATIONS_DIR, folder, "migration.sql"), "utf8"));
  }
  const db = new PrismaClient({
    adapter: new PrismaPGlite(pg),
    transactionOptions: { timeout: 60_000, maxWait: 60_000 },
  });
  await runSeed(db, SEED_DIR);
  return db;
}
