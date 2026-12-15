import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "@/lib/db/schema";

/** Drizzle untuk driver Postgres apa pun (Neon di aplikasi, PGlite di test). */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
