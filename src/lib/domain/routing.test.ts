import { describe, expect, it } from "vitest";
import { canTransitionPeriod } from "./period";
import { rangesOverlap } from "./delegation";
import { type OrgEmployee, type OrgUnit, suggestRoutes, validateRoute } from "./routing";

// DIR(1) → DIV(2) → BAG(3), dan DIV(4) tanpa kepala divisi.
const units: OrgUnit[] = [
  { id: 1, level: "DIREKTORAT", parentId: null },
  { id: 2, level: "DIVISI", parentId: 1 },
  { id: 3, level: "BAGIAN", parentId: 2 },
  { id: 4, level: "DIVISI", parentId: 1 },
  { id: 5, level: "BAGIAN", parentId: 4 },
];
const employees: OrgEmployee[] = [
  { id: 10, unitId: 1, grade: "DIREKTUR" },
  { id: 20, unitId: 2, grade: "KADIV" },
  { id: 30, unitId: 3, grade: "KABAG" },
  { id: 31, unitId: 3, grade: "STAF" },
  { id: 50, unitId: 5, grade: "KABAG" },
  { id: 51, unitId: 5, grade: "STAF" },
];
const routes = suggestRoutes(units, employees);

describe("suggestRoutes", () => {
  it("staf: kabag lalu kadiv", () => {
    expect(routes.get(31)).toEqual({ approver1Id: 30, approver2Id: 20 });
  });

  it("kabag: kadiv lalu direktur", () => {
    expect(routes.get(30)).toEqual({ approver1Id: 20, approver2Id: 10 });
  });

  it("kadiv: direktur saja", () => {
    expect(routes.get(20)).toEqual({ approver1Id: 10, approver2Id: null });
  });

  it("direktur tidak punya atasan", () => {
    expect(routes.get(10)).toEqual({ approver1Id: null, approver2Id: null });
  });

  it("jabatan kosong dilewati ke atas", () => {
    expect(routes.get(50)).toEqual({ approver1Id: 10, approver2Id: null });
    expect(routes.get(51)).toEqual({ approver1Id: 50, approver2Id: 10 });
  });
});

describe("validateRoute", () => {
  it("menolak diri sendiri, atasan sama, dan atasan 2 tanpa atasan 1", () => {
    expect(validateRoute(1, 1, null)).toMatch(/dirinya sendiri/);
    expect(validateRoute(1, 2, 2)).toMatch(/berbeda/);
    expect(validateRoute(1, null, 2)).toMatch(/atasan 1/);
    expect(validateRoute(1, 2, 3)).toBeNull();
    expect(validateRoute(1, null, null)).toBeNull();
  });
});

describe("periode dan delegasi", () => {
  it("hanya transisi status periode yang diizinkan", () => {
    expect(canTransitionPeriod("DRAFT", "OPEN")).toBe(true);
    expect(canTransitionPeriod("CLOSED", "OPEN")).toBe(true);
    expect(canTransitionPeriod("DRAFT", "CLOSED")).toBe(false);
  });

  it("rentang tanggal inklusif dianggap beririsan di hari yang sama", () => {
    const a = { startDate: "2026-01-01", endDate: "2026-01-10" };
    expect(rangesOverlap(a, { startDate: "2026-01-10", endDate: "2026-01-12" })).toBe(true);
    expect(rangesOverlap(a, { startDate: "2026-01-11", endDate: "2026-01-12" })).toBe(false);
  });
});
