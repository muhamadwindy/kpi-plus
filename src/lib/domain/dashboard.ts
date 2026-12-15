import { ACHIEVEMENT_CAP, GRADES, type GradeKey, gradeOf } from "./scoring";

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Lembar dianggap tertahan bila sudah selama ini menunggu di tahap approval yang sama. */
export const STUCK_DAYS = 7;

/** Rata-rata nilai per kelompok, dari yang tertinggi. Nilai null diabaikan. */
export function averageBy<T>(rows: T[], key: (r: T) => string, value: (r: T) => number | null) {
  const groups = new Map<string, { sum: number; count: number }>();
  for (const r of rows) {
    const v = value(r);
    if (v === null || !Number.isFinite(v)) continue;
    const g = groups.get(key(r)) ?? { sum: 0, count: 0 };
    g.sum += v;
    g.count += 1;
    groups.set(key(r), g);
  }
  return [...groups]
    .map(([name, g]) => ({ name, average: round2(g.sum / g.count), count: g.count }))
    .sort((a, b) => b.average - a.average || a.name.localeCompare(b.name));
}

/** Jumlah lembar per predikat, urut dari Istimewa ke Kurang; predikat tanpa lembar tetap muncul dengan 0. */
export function gradeDistribution(scores: (number | null)[]) {
  const counts = new Map<GradeKey, number>(GRADES.map((g) => [g.key, 0]));
  for (const s of scores) if (s !== null) counts.set(gradeOf(s).key, counts.get(gradeOf(s).key)! + 1);
  return GRADES.map((g) => ({ key: g.key, label: g.label, count: counts.get(g.key)! }));
}

/** Rata-rata capaian (%) per perspektif BSC, dibatasi ACHIEVEMENT_CAP seperti skor. */
export function perspectiveAchievement<P extends string>(items: { perspective: P; achievement: number | null }[], order: readonly P[]) {
  const avg = averageBy(items, (i) => i.perspective, (i) => (i.achievement === null ? null : Math.min(i.achievement, ACHIEVEMENT_CAP)));
  return order.map((p) => {
    const hit = avg.find((a) => a.name === p);
    return { perspective: p, average: hit?.average ?? null, count: hit?.count ?? 0 };
  });
}

/** Hari penuh sejak `from` sampai `now`. */
export function daysSince(from: Date, now: Date) {
  return Math.max(0, Math.floor((now.getTime() - from.getTime()) / 86_400_000));
}
