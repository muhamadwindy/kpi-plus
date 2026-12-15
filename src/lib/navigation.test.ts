import { describe, expect, it } from "vitest";
import { buildNav, isActivePath } from "./navigation";

const hrefs = (roles: Parameters<typeof buildNav>[0]) => buildNav(roles).flatMap((g) => g.items.map((i) => i.href));

describe("buildNav", () => {
  it("pegawai biasa hanya melihat dashboard dan lembarnya", () => {
    expect(hrefs({ isAdmin: false, isApprover: false, isEmployee: true })).toEqual(["/dashboard", "/sheets"]);
  });

  it("atasan yang juga pegawai melihat lembar, persetujuan, dan delegasi", () => {
    expect(hrefs({ isAdmin: false, isApprover: true, isEmployee: true })).toEqual([
      "/dashboard",
      "/sheets",
      "/approvals",
      "/delegations",
    ]);
  });

  it("admin tanpa posisi tidak melihat lembar sendiri", () => {
    const result = hrefs({ isAdmin: true, isApprover: false, isEmployee: false });
    expect(result).not.toContain("/sheets");
    expect(result).toContain("/admin/master");
  });
});

describe("isActivePath", () => {
  it("cocok untuk halaman turunan, tidak untuk prefix lain", () => {
    expect(isActivePath("/sheets/12", "/sheets")).toBe(true);
    expect(isActivePath("/sheetsx", "/sheets")).toBe(false);
  });
});
