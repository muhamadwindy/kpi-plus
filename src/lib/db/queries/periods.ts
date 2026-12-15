import { count, desc, eq, ne } from "drizzle-orm";
import { kpiSheets, periods } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";

export async function listPeriods(db: Db) {
  const sheetCounts = db
    .select({ periodId: kpiSheets.periodId, sheets: count().as("sheets") })
    .from(kpiSheets)
    .groupBy(kpiSheets.periodId)
    .as("sheet_counts");
  return db
    .select({
      id: periods.id,
      year: periods.year,
      name: periods.name,
      openDate: periods.openDate,
      closeDate: periods.closeDate,
      status: periods.status,
      sheets: sheetCounts.sheets,
    })
    .from(periods)
    .leftJoin(sheetCounts, eq(sheetCounts.periodId, periods.id))
    .orderBy(desc(periods.year));
}

export async function getPeriod(db: Db, id: number) {
  const [row] = await db.select().from(periods).where(eq(periods.id, id));
  return row ?? null;
}

/** Periode default untuk halaman rute: yang terbaru dan belum ditutup, atau yang terbaru. */
export async function defaultPeriod(db: Db) {
  const [open] = await db.select().from(periods).where(ne(periods.status, "CLOSED")).orderBy(desc(periods.year)).limit(1);
  if (open) return open;
  const [latest] = await db.select().from(periods).orderBy(desc(periods.year)).limit(1);
  return latest ?? null;
}

export async function countSheets(db: Db, periodId: number) {
  return db.$count(kpiSheets, eq(kpiSheets.periodId, periodId));
}
