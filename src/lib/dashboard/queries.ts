import type { Db } from "@/lib/db/types";
import { num } from "@/lib/db/convert";
import type { SheetStatus } from "@/lib/db/enums";
import { averageBy, daysSince, gradeDistribution, perspectiveAchievement, STUCK_DAYS } from "@/lib/domain/dashboard";
import { PERSPECTIVES } from "@/lib/master/entities";

const STATUS_ORDER: SheetStatus[] = ["PREVIEW", "SELF_ASSESSMENT", "APPROVAL_1", "APPROVAL_2", "REJECTED", "DONE"];

/**
 * Ringkasan satu periode untuk admin. Skor per unit, predikat, dan perspektif hanya dari lembar DONE,
 * karena skor lembar yang belum final masih bisa berubah.
 */
export async function adminDashboard(db: Db, periodId: number, now = new Date()) {
  const [grouped, done, waiting] = await Promise.all([
    db.kpiSheet.groupBy({ by: ["status"], where: { periodId }, _count: { _all: true } }),
    db.kpiSheet.findMany({
      where: { periodId, status: "DONE" },
      select: {
        score: true,
        position: { select: { orgUnit: { select: { name: true } } } },
        items: { select: { perspective: true, achievement: true } },
      },
    }),
    db.kpiSheet.findMany({
      where: { periodId, status: { in: ["APPROVAL_1", "APPROVAL_2"] } },
      select: {
        id: true,
        status: true,
        updatedAt: true,
        employee: { select: { name: true, nip: true } },
        approver1: { select: { name: true } },
        approver2: { select: { name: true } },
      },
      orderBy: { updatedAt: "asc" },
    }),
  ]);

  const count = new Map(grouped.map((g) => [g.status, g._count._all]));
  const statuses = STATUS_ORDER.map((status) => ({ status, count: count.get(status) ?? 0 }));
  const scores = done.map((s) => num(s.score));

  const stuck = waiting
    .map((s) => ({
      id: s.id,
      status: s.status,
      name: s.employee.name,
      nip: s.employee.nip,
      approver: (s.status === "APPROVAL_1" ? s.approver1?.name : s.approver2?.name) ?? null,
      days: daysSince(s.updatedAt, now),
    }))
    .filter((s) => s.days >= STUCK_DAYS);

  return {
    total: statuses.reduce((a, s) => a + s.count, 0),
    statuses,
    doneCount: done.length,
    averageScore: averageBy(scores, () => "all", (s) => s)[0]?.average ?? null,
    units: averageBy(done, (s) => s.position.orgUnit.name, (s) => num(s.score)),
    grades: gradeDistribution(scores),
    perspectives: perspectiveAchievement(
      done.flatMap((s) => s.items.map((i) => ({ perspective: i.perspective, achievement: num(i.achievement) }))),
      PERSPECTIVES,
    ),
    stuck,
  };
}
export type AdminDashboard = Awaited<ReturnType<typeof adminDashboard>>;

/**
 * Papan apresiasi: Top 5 pegawai dan Top 3 unit dari periode terakhir yang sudah punya lembar selesai.
 * Seri skor diurutkan berdasarkan nama supaya urutannya stabil.
 */
export async function appreciationBoard(db: Db) {
  const period = await db.period.findFirst({
    where: { sheets: { some: { status: "DONE" } } },
    orderBy: { year: "desc" },
    select: { id: true, name: true },
  });
  if (!period) return null;

  const done = await db.kpiSheet.findMany({
    where: { periodId: period.id, status: "DONE", score: { not: null } },
    select: {
      id: true,
      score: true,
      employee: { select: { name: true } },
      position: { select: { name: true, orgUnit: { select: { name: true } } } },
    },
  });
  const rows = done.map((s) => ({
    id: s.id,
    name: s.employee.name,
    position: s.position.name,
    unit: s.position.orgUnit.name,
    score: num(s.score)!,
  }));
  const people = [...rows].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).slice(0, 5);
  const units = averageBy(rows, (r) => r.unit, (r) => r.score).slice(0, 3);
  return { period: period.name, people, units, total: rows.length };
}
export type AppreciationBoard = NonNullable<Awaited<ReturnType<typeof appreciationBoard>>>;

/** Lembar pegawai di semua periode (untuk tren) dan rincian item lembar terbaru. */
export async function employeeDashboard(db: Db, employeeId: number) {
  const sheets = await db.kpiSheet.findMany({
    where: { employeeId, status: { notIn: ["DRAFT", "PREVIEW"] } },
    select: {
      id: true,
      status: true,
      score: true,
      gradeLabel: true,
      period: { select: { name: true, year: true } },
      items: {
        select: { id: true, name: true, perspective: true, weight: true, achievement: true, score: true },
        orderBy: [{ source: "asc" }, { id: "asc" }],
      },
    },
    orderBy: { period: { year: "asc" } },
  });
  const current = sheets.at(-1);
  return {
    trend: sheets.map((s) => ({ period: s.period.name, year: s.period.year, score: num(s.score), status: s.status })),
    current: current
      ? {
          id: current.id,
          status: current.status,
          score: num(current.score),
          period: current.period.name,
          items: current.items.map((i) => ({
            id: i.id,
            name: i.name,
            perspective: i.perspective,
            weight: num(i.weight),
            achievement: num(i.achievement),
          })),
        }
      : null,
  };
}
export type EmployeeDashboard = Awaited<ReturnType<typeof employeeDashboard>>;
