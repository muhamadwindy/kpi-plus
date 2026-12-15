import type { Period } from "@/generated/prisma/client";
import { toDateString } from "@/lib/db/convert";
import type { Db } from "@/lib/db/types";

/** Periode dengan tanggal sebagai string "YYYY-MM-DD", bentuk yang dipakai UI dan lib/domain. */
export function toPeriodRow(p: Period) {
  return { ...p, openDate: toDateString(p.openDate), closeDate: toDateString(p.closeDate) };
}

export type PeriodRow = ReturnType<typeof toPeriodRow>;

export async function listPeriods(db: Db) {
  const rows = await db.period.findMany({
    include: { _count: { select: { sheets: true } } },
    orderBy: { year: "desc" },
  });
  return rows.map(({ _count, ...p }) => ({ ...toPeriodRow(p), sheets: _count.sheets }));
}

export async function getPeriod(db: Db, id: number) {
  const row = await db.period.findUnique({ where: { id } });
  return row ? toPeriodRow(row) : null;
}

/** Periode default untuk halaman rute: yang terbaru dan belum ditutup, atau yang terbaru. */
export async function defaultPeriod(db: Db) {
  const row =
    (await db.period.findFirst({ where: { status: { not: "CLOSED" } }, orderBy: { year: "desc" } })) ??
    (await db.period.findFirst({ orderBy: { year: "desc" } }));
  return row ? toPeriodRow(row) : null;
}

export async function countSheets(db: Db, periodId: number) {
  return db.kpiSheet.count({ where: { periodId } });
}
