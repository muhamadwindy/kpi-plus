import { beforeAll, describe, expect, it } from "vitest";
import { fromDateString } from "@/lib/db/convert";
import { todayJakarta } from "@/lib/domain/delegation";
import { createTestDb } from "@/test/db";
import { approveSheet, rejectSheet } from "./approve";
import { submitSheet } from "./fill";

let db: Awaited<ReturnType<typeof createTestDb>>;

const emp = async (nip: string) => db.employee.findUniqueOrThrow({ where: { nip } });
const sheetOf = (nip: string) =>
  db.kpiSheet.findFirstOrThrow({ where: { employee: { nip }, period: { year: 2026 } }, include: { items: true } });
const lastHistory = (sheetId: number) => db.approvalHistory.findFirstOrThrow({ where: { sheetId }, orderBy: { id: "desc" } });

beforeAll(async () => {
  db = await createTestDb();
});

describe("persetujuan", () => {
  it("hanya atasan pada tahap yang sedang berjalan yang bisa memutuskan", async () => {
    // BS0021 menunggu atasan 1 (Budi). Rina adalah atasan 2, belum gilirannya.
    const sheet = await sheetOf("BS0021");
    expect(sheet.status).toBe("APPROVAL_1");
    const rina = await emp("BS0003");
    expect(sheet.approver2Id).toBe(rina.id);
    await expect(approveSheet(db, sheet.id, rina.id, rina.userId!, null)).rejects.toThrow(/tidak sedang menunggu persetujuan Anda/);

    const dewi = await emp("BS0008");
    await expect(rejectSheet(db, sheet.id, dewi.id, dewi.userId!, "alasan", {})).rejects.toThrow(/tidak sedang menunggu/);
  });

  it("approve atasan 1 meneruskan ke atasan 2 dan memberi notifikasi ke pemilik dan atasan 2", async () => {
    const sheet = await sheetOf("BS0021");
    const budi = await emp("BS0007");
    const rina = await emp("BS0003");
    await approveSheet(db, sheet.id, budi.id, budi.userId!, "Sesuai target.");

    expect((await sheetOf("BS0021")).status).toBe("APPROVAL_2");
    expect(await lastHistory(sheet.id)).toMatchObject({ action: "APPROVE", fromStatus: "APPROVAL_1", toStatus: "APPROVAL_2", note: "Sesuai target." });
    expect(await db.notification.count({ where: { userId: rina.userId!, link: `/approvals/${sheet.id}`, readAt: null } })).toBeGreaterThan(0);
  });

  it("approve atasan 2 menyelesaikan lembar dan memberi tahu skor ke pemilik", async () => {
    const sheet = await sheetOf("BS0021");
    const rina = await emp("BS0003");
    const owner = await emp("BS0021");
    await approveSheet(db, sheet.id, rina.id, rina.userId!, null);

    expect((await sheetOf("BS0021")).status).toBe("DONE");
    const note = await db.notification.findFirstOrThrow({ where: { userId: owner.userId!, title: "Lembar KPI 2026 disetujui final" } });
    expect(note.body).toMatch(/skor/);
  });

  it("reject di atasan 2 mengembalikan ke pegawai dengan catatan per item, lalu submit ulang mulai dari atasan 1", async () => {
    const sheet = await sheetOf("BS0028");
    expect(sheet.status).toBe("APPROVAL_2");
    const approver2 = await db.employee.findUniqueOrThrow({ where: { id: sheet.approver2Id! } });
    const owner = await emp("BS0028");
    const [first] = sheet.items;

    await rejectSheet(db, sheet.id, approver2.id, approver2.userId!, "Bukti realisasi belum lengkap.", { [first.id]: "Lampirkan laporan bulanan." });

    const rejected = await sheetOf("BS0028");
    expect(rejected.status).toBe("REJECTED");
    expect(rejected.items.find((i) => i.id === first.id)!.reviewerNote).toBe("Lampirkan laporan bulanan.");
    expect(rejected.items.filter((i) => i.reviewerNote !== null)).toHaveLength(1);
    expect(await lastHistory(sheet.id)).toMatchObject({ action: "REJECT", fromStatus: "APPROVAL_2", note: "Bukti realisasi belum lengkap." });
    expect(await db.notification.count({ where: { userId: owner.userId!, title: "Lembar KPI 2026 dikembalikan" } })).toBe(1);

    await submitSheet(db, sheet.id, owner.id, owner.userId!);
    expect((await sheetOf("BS0028")).status).toBe("APPROVAL_1");
  });

  it("pengganti yang sedang menerima delegasi bisa memutuskan atas nama atasan", async () => {
    const sheet = await sheetOf("BS0028");
    const approver1 = await db.employee.findUniqueOrThrow({ where: { id: sheet.approver1Id! } });
    const delegate = await emp("BS0022");
    const today = fromDateString(todayJakarta());
    await db.delegation.create({ data: { approverId: approver1.id, delegateId: delegate.id, startDate: today, endDate: today } });

    await approveSheet(db, sheet.id, delegate.id, delegate.userId!, null);
    const sheetAfter = await sheetOf("BS0028");
    expect(sheetAfter.status).toBe("APPROVAL_2");
    // Catatan penolakan lama sudah ditindaklanjuti, jadi dibersihkan saat disetujui.
    expect(sheetAfter.items.every((i) => i.reviewerNote === null)).toBe(true);
    expect((await lastHistory(sheet.id)).actorId).toBe(delegate.userId);
  });

  it("lembar yang sudah selesai tidak bisa diputuskan lagi", async () => {
    const sheet = await sheetOf("BS0021");
    const rina = await emp("BS0003");
    await expect(approveSheet(db, sheet.id, rina.id, rina.userId!, null)).rejects.toThrow(/tidak sedang menunggu/);
  });
});
