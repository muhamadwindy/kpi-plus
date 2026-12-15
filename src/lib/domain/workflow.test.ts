import { describe, expect, it } from "vitest";
import { canPerform, nextStatus, previousStatus, WorkflowError } from "./workflow";

const two = { hasApprover2: true };
const one = { hasApprover2: false };

describe("alur normal", () => {
  it("generate → blast → submit → approve 1 → approve 2 → selesai", () => {
    let s = nextStatus(null, "GENERATE", two);
    expect(s).toBe("PREVIEW");
    s = nextStatus(s, "BLAST", two);
    expect(s).toBe("SELF_ASSESSMENT");
    s = nextStatus(s, "SUBMIT", two);
    expect(s).toBe("APPROVAL_1");
    s = nextStatus(s, "APPROVE", two);
    expect(s).toBe("APPROVAL_2");
    expect(nextStatus(s, "APPROVE", two)).toBe("DONE");
  });

  it("tanpa atasan 2, approve atasan 1 langsung selesai", () => {
    expect(nextStatus("APPROVAL_1", "APPROVE", one)).toBe("DONE");
  });
});

describe("reject", () => {
  it("atasan 1 maupun atasan 2 bisa menolak", () => {
    expect(nextStatus("APPROVAL_1", "REJECT", two)).toBe("REJECTED");
    expect(nextStatus("APPROVAL_2", "REJECT", two)).toBe("REJECTED");
  });

  it("lembar yang ditolak disubmit ulang ke atasan 1", () => {
    expect(nextStatus("REJECTED", "SUBMIT", two)).toBe("APPROVAL_1");
  });

  it("tidak bisa menolak lembar yang belum disubmit atau sudah selesai", () => {
    expect(canPerform("SELF_ASSESSMENT", "REJECT", two)).toBe(false);
    expect(canPerform("DONE", "REJECT", two)).toBe(false);
  });
});

describe("aksi yang tidak diizinkan", () => {
  it.each([
    ["SELF_ASSESSMENT", "GENERATE"],
    ["APPROVAL_1", "BLAST"],
    ["PREVIEW", "SUBMIT"],
    ["DONE", "SUBMIT"],
    ["SELF_ASSESSMENT", "APPROVE"],
  ] as const)("%s tidak bisa %s", (from, action) => {
    expect(() => nextStatus(from, action, two)).toThrow(WorkflowError);
  });
});

describe("mundurkan workflow", () => {
  it("mundur satu langkah sesuai ada/tidaknya atasan 2", () => {
    expect(previousStatus("APPROVAL_2", two)).toBe("APPROVAL_1");
    expect(previousStatus("DONE", two)).toBe("APPROVAL_2");
    expect(previousStatus("DONE", one)).toBe("APPROVAL_1");
    expect(previousStatus("REJECTED", two)).toBe("SELF_ASSESSMENT");
    expect(previousStatus("PREVIEW", two)).toBeNull();
  });
});
