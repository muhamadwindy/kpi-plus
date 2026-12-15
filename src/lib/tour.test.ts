import { describe, expect, it } from "vitest";
import { tourSteps } from "./tour";

const roles = (r: Partial<{ isAdmin: boolean; isApprover: boolean; isEmployee: boolean }>) => ({
  isAdmin: false,
  isApprover: false,
  isEmployee: false,
  ...r,
});

describe("tur", () => {
  it("setiap peran mendapat 4–5 langkah dan diakhiri notifikasi", () => {
    for (const r of [roles({ isAdmin: true }), roles({ isApprover: true, isEmployee: true }), roles({ isEmployee: true })]) {
      const steps = tourSteps(r);
      expect(steps.length).toBeGreaterThanOrEqual(4);
      expect(steps.length).toBeLessThanOrEqual(5);
      expect(steps.at(-1)?.target).toBe('[data-tour="bell"]');
    }
  });

  it("langkah menu hanya menunjuk menu yang dimiliki peran itu", () => {
    const employee = tourSteps(roles({ isEmployee: true })).map((s) => s.target ?? "");
    expect(employee.some((t) => t.includes("/admin"))).toBe(false);
    expect(employee.some((t) => t.includes("/approvals"))).toBe(false);
  });
});
