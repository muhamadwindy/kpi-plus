import { describe, expect, it } from "vitest";
import { averageBy, daysSince, gradeDistribution, perspectiveAchievement } from "./dashboard";

describe("agregasi dashboard", () => {
  it("averageBy mengabaikan nilai kosong dan mengurutkan dari tertinggi", () => {
    const rows = [
      { unit: "A", score: 90 },
      { unit: "A", score: 100 },
      { unit: "B", score: 110 },
      { unit: "C", score: null },
    ];
    expect(averageBy(rows, (r) => r.unit, (r) => r.score)).toEqual([
      { name: "B", average: 110, count: 1 },
      { name: "A", average: 95, count: 2 },
    ]);
  });

  it("gradeDistribution menghitung semua predikat termasuk yang nol", () => {
    const dist = gradeDistribution([115, 110, 100, 89.99, null, 50]);
    expect(dist.map((d) => [d.label, d.count])).toEqual([
      ["Istimewa", 2],
      ["Sangat Baik", 1],
      ["Baik", 0],
      ["Cukup", 1],
      ["Kurang", 1],
    ]);
  });

  it("perspectiveAchievement membatasi capaian 120% dan mempertahankan urutan perspektif", () => {
    const res = perspectiveAchievement(
      [
        { perspective: "NASABAH", achievement: 150 },
        { perspective: "NASABAH", achievement: 100 },
        { perspective: "FINANSIAL", achievement: null },
      ],
      ["FINANSIAL", "NASABAH"] as const,
    );
    expect(res).toEqual([
      { perspective: "FINANSIAL", average: null, count: 0 },
      { perspective: "NASABAH", average: 110, count: 2 },
    ]);
  });

  it("daysSince menghitung hari penuh dan tidak negatif", () => {
    const now = new Date("2026-12-15T10:00:00Z");
    expect(daysSince(new Date("2026-12-08T10:00:01Z"), now)).toBe(6);
    expect(daysSince(new Date("2026-12-08T10:00:00Z"), now)).toBe(7);
    expect(daysSince(new Date("2026-12-16T00:00:00Z"), now)).toBe(0);
  });
});
