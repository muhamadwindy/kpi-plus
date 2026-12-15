import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import * as schema from "@/lib/db/schema";
import { runSeed } from "@/lib/db/seed";

export const SEED_DIR = path.join(process.cwd(), "seed");

/** Postgres in-process dengan migrasi asli + data seed. */
export async function createTestDb() {
  const db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  await runSeed(db, SEED_DIR);
  return db;
}
