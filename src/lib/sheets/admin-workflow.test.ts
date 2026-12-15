import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "@/test/db";
import { changeApprovers, rollbackSheet } from "./admin-workflow";
import { approveSheet } from "./approve";

let db: Awaited<ReturnType<typeof createTestDb>>;
const ADMIN = "usr_bs9999";

const emp = (nip: string) => db.employee.findUniqueOrThrow({ where: { nip } });
const sheetOf = (nip: string) => db.kpiSheet.findFirstOrThrow({ where: { employee: { nip }, period: { year: 2026 } } });
const lastHistory = (sheetId: number) => db.approvalHistory.findFirstOrThrow({ where: { sheetId }, orderBy: { id: "desc" } });

beforeAll(async () => {
  db = await createTestDb();
});

describe("mundurkan workflow", () => {
  it("APPROVAL_2 kembali ke APPROVAL_1, tercatat dengan alasan, dan atasan 1 diberi tahu", async () => {
    const sheet = await sheetOf("BS0028");
    expect(sheet.status).toBe("APPROVAL_2");
    const approver1 = await db.employee.findUniqueOrThrow({ where: { id: sheet.approver1Id! } });

    await rollbackSheet(db, sheet.id, ADMIN, "Atasan 1 salah menyetujui.");

    expect((await sheetOf("BS0028")).status).toBe("APPROVAL_1");
    expect(await lastHistory(sheet.id)).toMatchObject({
      action: "ROLLBACK",
      fromStatus: "APPROVAL_2",
      toStatus: "APPROVAL_1",
      note: "Atasan 1 salah menyetujui.",
      actorId: ADMIN,
    });
    const note = await db.notification.findFirst({
      where: { userId: approver1.userId!, title: "Lembar KPI kembali menunggu persetujuan" },
    });
    expect(note?.body).toMatch(/salah menyetujui/);

    const audit = await db.auditLog.findFirstOrThrow({ where: { entity: "kpi-sheets", entityId: String(sheet.id) }, orderBy: { id: "desc" } });
    expect(audit).toMatchObject({
      actorId: ADMIN,
      before: { status: "APPROVAL_2" },
      after: { status: "APPROVAL_1", reason: "Atasan 1 salah menyetujui." },
    });
  });

  it("lembar selesai bisa dimundurkan ke tahap persetujuan terakhirnya", async () => {
    const done = await db.kpiSheet.findFirstOrThrow({ where: { status: "DONE", period: { year: 2026 }, approver2Id: { not: null } } });
    await rollbackSheet(db, done.id, ADMIN, "Perlu diperiksa ulang.");
    expect((await db.kpiSheet.findUniqueOrThrow({ where: { id: done.id } })).status).toBe("APPROVAL_2");
  });

  it("lembar di periode yang ditutup tidak bisa dimundurkan", async () => {
    const old = await db.kpiSheet.findFirstOrThrow({ where: { period: { year: 2025 } } });
    await expect(rollbackSheet(db, old.id, ADMIN, "coba")).rejects.toThrow(/Periode sudah ditutup/);
  });
});

describe("ganti atasan", () => {
  it("atasan 1 baru bisa langsung memutuskan lembar yang menunggu di tahapnya, dan diberi tahu", async () => {
    const sheet = await sheetOf("BS0028"); // APPROVAL_1 setelah dimundurkan di atas
    const newApprover = await emp("BS0004");
    await changeApprovers(db, sheet.id, ADMIN, { approver1Id: newApprover.id, approver2Id: sheet.approver2Id, reason: "Atasan lama cuti panjang." });

    const history = await lastHistory(sheet.id);
    expect(history.action).toBe("CHANGE_APPROVER");
    expect(history.note).toMatch(/Atasan 1: .+ → .+\. Alasan: Atasan lama cuti panjang\./);

    const note = await db.notification.findFirst({ where: { userId: newApprover.userId!, link: `/approvals/${sheet.id}` } });
    expect(note?.title).toBe("Lembar KPI menunggu persetujuan");

    await approveSheet(db, sheet.id, newApprover.id, newApprover.userId!, null);
    expect((await sheetOf("BS0028")).status).toBe("APPROVAL_2");
  });

  it("menolak atasan 2 kosong saat lembar sedang menunggu atasan 2", async () => {
    const sheet = await sheetOf("BS0028");
    await expect(
      changeApprovers(db, sheet.id, ADMIN, { approver1Id: sheet.approver1Id, approver2Id: null, reason: "x" }),
    ).rejects.toThrow(/tidak boleh dikosongkan/);
  });

  it("menolak pegawai menjadi atasan dirinya sendiri, dan perubahan yang tidak mengubah apa pun", async () => {
    const sheet = await sheetOf("BS0028");
    await expect(
      changeApprovers(db, sheet.id, ADMIN, { approver1Id: sheet.employeeId, approver2Id: sheet.approver2Id, reason: "x" }),
    ).rejects.toThrow(/dirinya sendiri/);
    await expect(
      changeApprovers(db, sheet.id, ADMIN, { approver1Id: sheet.approver1Id, approver2Id: sheet.approver2Id, reason: "x" }),
    ).rejects.toThrow(/Tidak ada perubahan/);
  });

  it("lembar yang sudah selesai tidak bisa diganti atasannya", async () => {
    const done = await db.kpiSheet.findFirstOrThrow({ where: { status: "DONE", period: { year: 2026 } } });
    const someone = await emp("BS0004");
    await expect(
      changeApprovers(db, done.id, ADMIN, { approver1Id: someone.id, approver2Id: null, reason: "x" }),
    ).rejects.toThrow(/sudah selesai/);
  });
});
