import type { Polarity } from "@/lib/db/schema/enums";

export const ACHIEVEMENT_CAP = 120;

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Capaian dalam persen (0–120). Null jika realisasi belum diisi. */
export function achievement(polarity: Polarity, target: number, actual: number | null): number | null {
  if (actual === null) return null;
  let ratio: number;
  if (polarity === "HIGHER_BETTER") {
    ratio = target === 0 ? (actual > 0 ? Infinity : 1) : actual / target;
  } else {
    ratio = actual === 0 ? (target > 0 ? Infinity : 1) : target / actual;
  }
  return round2(Math.min(Math.max(ratio, 0) * 100, ACHIEVEMENT_CAP));
}

/** Skor item = capaian × bobot, dengan bobot dalam persen (total lembar 100). */
export function itemScore(achievementPct: number | null, weight: number): number | null {
  return achievementPct === null ? null : round2((achievementPct * weight) / 100);
}

export type ScorableItem = { polarity: Polarity; target: number; actual: number | null; weight: number };

export function scoreItem(item: ScorableItem) {
  const pct = achievement(item.polarity, item.target, item.actual);
  return { achievement: pct, score: itemScore(pct, item.weight) };
}

/** Skor lembar = jumlah skor item. Null jika ada item yang belum diisi. */
export function sheetScore(items: ScorableItem[]): number | null {
  let total = 0;
  for (const item of items) {
    const { score } = scoreItem(item);
    if (score === null) return null;
    total += score;
  }
  return round2(total);
}

/** Predikat dari tertinggi ke terendah. `key` dipakai untuk warna (CSS variable --grade-<key>). */
export const GRADES = [
  { min: 110, label: "Istimewa", key: "istimewa" },
  { min: 100, label: "Sangat Baik", key: "sangat-baik" },
  { min: 90, label: "Baik", key: "baik" },
  { min: 75, label: "Cukup", key: "cukup" },
  { min: -Infinity, label: "Kurang", key: "kurang" },
] as const;

export type Grade = (typeof GRADES)[number];
export type GradeKey = Grade["key"];

export function gradeOf(score: number): Grade {
  return GRADES.find((g) => score >= g.min)!;
}

export function gradeLabel(score: number): string {
  return gradeOf(score).label;
}

/** Cari predikat dari label yang tersimpan di DB (kolom grade_label). */
export function gradeByLabel(label: string): Grade | undefined {
  return GRADES.find((g) => g.label === label);
}

export function totalWeight(items: { weight: number }[]): number {
  return round2(items.reduce((sum, i) => sum + i.weight, 0));
}

export function isWeightComplete(items: { weight: number }[]): boolean {
  return totalWeight(items) === 100;
}
