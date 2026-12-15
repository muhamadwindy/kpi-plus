import { describe, expect, it } from "vitest";
import { auditChanges, auditKind } from "./audit";

describe("audit log", () => {
  it("jenis perubahan dari ada/tidaknya before dan after", () => {
    expect(auditKind(null, { a: 1 })).toBe("create");
    expect(auditKind({ a: 1 }, null)).toBe("delete");
    expect(auditKind({ a: 1 }, { a: 2 })).toBe("update");
  });

  it("hanya field yang berubah yang ditampilkan", () => {
    expect(auditChanges({ name: "A", weight: 10, note: null }, { name: "A", weight: 15, note: "" })).toEqual([
      { field: "weight", before: "10", after: "15" },
    ]);
  });

  it("create menampilkan semua field di sisi sesudah", () => {
    expect(auditChanges(null, { code: "K1", tags: ["x"] })).toEqual([
      { field: "code", before: "—", after: "K1" },
      { field: "tags", before: "—", after: '["x"]' },
    ]);
  });
});
