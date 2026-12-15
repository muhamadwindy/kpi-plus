import { describe, expect, it } from "vitest";
import { checkWeights, type WeightedItem } from "./weights";

const master = (weight: number): WeightedItem => ({ source: "MASTER", weight });
const custom = (weight: number): WeightedItem => ({ source: "CUSTOM", weight });

describe("checkWeights", () => {
  it("lolos bila setiap bobot 5–40 dan total tepat 100", () => {
    const r = checkWeights([master(40), master(30), master(30)]);
    expect(r).toMatchObject({ total: 100, customTotal: 0, ok: true, errors: [] });
  });

  it("menandai item di bawah 5 atau di atas 40 berdasarkan index", () => {
    const r = checkWeights([master(4), master(41), master(55)]);
    expect([...r.itemErrors.keys()]).toEqual([0, 1, 2]);
    expect(r.itemErrors.get(0)).toBe("Bobot harus 5–40");
    expect(r.ok).toBe(false);
  });

  it("batas 5 dan 40 sendiri masih sah", () => {
    expect(checkWeights([master(5), master(40), master(40), master(15)]).ok).toBe(true);
  });

  it("total custom lebih dari 30 ditolak walau total 100", () => {
    const r = checkWeights([master(35), master(30), custom(20), custom(15)]);
    expect(r.total).toBe(100);
    expect(r.customTotal).toBe(35);
    expect(r.errors).toEqual(["Total bobot item custom 35, maksimal 30"]);
    expect(r.ok).toBe(false);
  });

  it("total custom tepat 30 masih sah", () => {
    expect(checkWeights([master(40), master(30), custom(15), custom(15)]).ok).toBe(true);
  });

  it("total selain 100 ditolak, termasuk kelebihan setelah menambah custom", () => {
    const r = checkWeights([master(40), master(30), master(30), custom(10)]);
    expect(r.total).toBe(110);
    expect(r.errors).toEqual(["Total bobot 110, harus tepat 100"]);
  });

  it("bobot desimal dibulatkan agar 33,33 + 33,33 + 33,34 tepat 100", () => {
    expect(checkWeights([master(33.33), master(33.33), master(33.34)]).ok).toBe(true);
  });

  it("bobot kosong (NaN) dianggap salah dan tidak merusak total", () => {
    const r = checkWeights([master(Number.NaN), master(40), master(40)]);
    expect(r.itemErrors.get(0)).toBe("Bobot harus berupa angka");
    expect(r.total).toBe(80);
  });

  it("total belum 100 masih boleh disimpan, tapi belum boleh submit", () => {
    const r = checkWeights([master(40), master(30)]);
    expect(r).toMatchObject({ canSave: true, ok: false, customError: null, totalError: "Total bobot 70, harus tepat 100" });
  });

  it("bobot item di luar batas atau total custom berlebih tidak boleh disimpan", () => {
    expect(checkWeights([master(45), master(55)]).canSave).toBe(false);
    expect(checkWeights([master(35), master(30), custom(20), custom(15)]).canSave).toBe(false);
  });

  it("lembar tanpa item tidak boleh submit", () => {
    expect(checkWeights([]).ok).toBe(false);
  });
});
