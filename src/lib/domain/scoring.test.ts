import { describe, expect, it } from "vitest";
import { achievement, gradeByLabel, gradeLabel, gradeOf, isWeightComplete, itemScore, sheetScore } from "./scoring";

describe("achievement", () => {
  it("HIGHER_BETTER = realisasi / target", () => {
    expect(achievement("HIGHER_BETTER", 100, 95)).toBe(95);
  });

  it("LOWER_BETTER = target / realisasi", () => {
    expect(achievement("LOWER_BETTER", 2, 4)).toBe(50);
  });

  it("dibatasi 120%", () => {
    expect(achievement("HIGHER_BETTER", 100, 200)).toBe(120);
    expect(achievement("LOWER_BETTER", 10, 1)).toBe(120);
  });

  it("realisasi kosong menghasilkan null", () => {
    expect(achievement("HIGHER_BETTER", 100, null)).toBeNull();
  });

  it("menangani nol tanpa NaN/Infinity", () => {
    expect(achievement("LOWER_BETTER", 0, 0)).toBe(100);
    expect(achievement("LOWER_BETTER", 3, 0)).toBe(120);
    expect(achievement("HIGHER_BETTER", 0, 5)).toBe(120);
    expect(achievement("HIGHER_BETTER", 10, 0)).toBe(0);
  });
});

describe("skor", () => {
  it("skor item = capaian × bobot", () => {
    expect(itemScore(110, 30)).toBe(33);
  });

  it("skor lembar = jumlah skor item (item kedua 125% dibatasi 120%)", () => {
    expect(
      sheetScore([
        { polarity: "HIGHER_BETTER", target: 100, actual: 100, weight: 60 },
        { polarity: "LOWER_BETTER", target: 5, actual: 4, weight: 40 },
      ]),
    ).toBe(108);
  });

  it("null jika ada item belum diisi", () => {
    expect(sheetScore([{ polarity: "HIGHER_BETTER", target: 1, actual: null, weight: 100 }])).toBeNull();
  });
});

describe("predikat", () => {
  it.each([
    [120, "Istimewa"],
    [110, "Istimewa"],
    [109.99, "Sangat Baik"],
    [100, "Sangat Baik"],
    [90, "Baik"],
    [75, "Cukup"],
    [74.99, "Kurang"],
  ])("%d → %s", (score, label) => {
    expect(gradeLabel(score)).toBe(label);
  });
});

describe("data predikat", () => {
  it("label tersimpan bisa dipetakan kembali ke predikatnya (untuk warna)", () => {
    expect(gradeByLabel("Sangat Baik")?.key).toBe("sangat-baik");
    expect(gradeByLabel("Tidak ada")).toBeUndefined();
    expect(gradeOf(-5).key).toBe("kurang");
  });
});

describe("bobot", () => {
  it("harus tepat 100", () => {
    expect(isWeightComplete([{ weight: 33.33 }, { weight: 33.33 }, { weight: 33.34 }])).toBe(true);
    expect(isWeightComplete([{ weight: 50 }, { weight: 40 }])).toBe(false);
  });
});
