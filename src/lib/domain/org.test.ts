import { describe, expect, it } from "vitest";
import { validateParent } from "./org";

describe("validateParent", () => {
  it("menerima hierarki yang benar", () => {
    expect(validateParent("DIREKTORAT", null)).toBeNull();
    expect(validateParent("DIVISI", "DIREKTORAT")).toBeNull();
    expect(validateParent("BAGIAN", "DIVISI")).toBeNull();
  });

  it("menolak direktorat yang punya induk", () => {
    expect(validateParent("DIREKTORAT", "DIVISI")).toMatch(/tidak boleh/);
  });

  it("menolak divisi/bagian tanpa induk atau induk level salah", () => {
    expect(validateParent("DIVISI", null)).toMatch(/wajib/);
    expect(validateParent("BAGIAN", "DIREKTORAT")).toMatch(/harus divisi/);
    expect(validateParent("BAGIAN", "BAGIAN")).toMatch(/harus divisi/);
  });
});
