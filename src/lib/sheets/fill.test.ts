import { beforeAll, describe, expect, it } from "vitest";
import { num } from "@/lib/db/convert";
import type { SheetItemInput } from "@/lib/validation/sheet";
import { createTestDb } from "@/test/db";
import { canUndoReset, resetSheet, saveSheetItems, submitSheet, undoReset } from "./fill";

let db: Awaited<ReturnType<typeof createTestDb>>;
let sheetId: number;
let dewiId: number;
const DEWI_USER = "usr_bs0008";

async function items() {
  return db.kpiSheetItem.findMany({ where: { sheetId }, orderBy: { id: "asc" } });
}

/** Input form dari item master saat ini, dengan bobot dan realisasi yang bisa ditimpa per index. */
async function masterInput(override: Record<number, { weight?: number; actual?: number | null }> = {}): Promise<SheetItemInput[]> {
  return (await items())
    .filter((i) => i.source === "MASTER")
    .map((i, idx) => ({
      id: i.id,
      source: "MASTER" as const,
      weight: override[idx]?.weight ?? num(i.weight),
      actual: override[idx]?.actual !== undefined ? override[idx].actual! : num(i.target),
    }));
}

const custom = (weight: number, name = "Program literasi keuangan nasabah"): SheetItemInput => ({
  id: null,
  source: "CUSTOM",
  name,
  perspective: "NASABAH",
  unit: "kegiatan",
  polarity: "HIGHER_BETTER",
  weight,
  target: 4,
  actual: 5,
});

beforeAll(async () => {
  db = await createTestDb();
  const sheet = await db.kpiSheet.findFirstOrThrow({
    where: { employee: { nip: "BS0008" }, period: { year: 2026 } },
    include: { items: true },
  });
  sheetId = sheet.id;
  dewiId = sheet.employeeId;
  expect(sheet.status).toBe("SELF_ASSESSMENT");
});

describe("isi lembar KPI", () => {
  it("lembar milik pegawai lain diperlakukan sebagai tidak ada", async () => {
    const other = await db.employee.findUniqueOrThrow({ where: { nip: "BS0021" } });
    await expect(saveSheetItems(db, sheetId, other.id, await masterInput())).rejects.toThrow(/tidak ditemukan/);
  });

  it("menyimpan realisasi dan menghitung skor; realisasi = target memberi skor 100", async () => {
    await saveSheetItems(db, sheetId, dewiId, await masterInput());
    const sheet = await db.kpiSheet.findUniqueOrThrow({ where: { id: sheetId } });
    expect(num(sheet.score)).toBe(100);
    expect(sheet.gradeLabel).toBe("Sangat Baik");
  });

  it("menolak bobot item di luar 5–40 dan item master yang dihilangkan", async () => {
    await expect(saveSheetItems(db, sheetId, dewiId, await masterInput({ 0: { weight: 45 } }))).rejects.toThrow(/5–40/);
    const withoutFirst = (await masterInput()).slice(1);
    await expect(saveSheetItems(db, sheetId, dewiId, withoutFirst)).rejects.toThrow(/tidak boleh ditambah atau dihapus/);
  });

  it("boleh menyimpan sementara walau total belum 100, tapi submit ditolak", async () => {
    const input = [...(await masterInput()), custom(10)];
    await saveSheetItems(db, sheetId, dewiId, input);
    expect((await items()).filter((i) => i.source === "CUSTOM")).toHaveLength(1);
    await expect(submitSheet(db, sheetId, dewiId, DEWI_USER)).rejects.toThrow(/Total bobot 110/);
  });

  it("total bobot custom lebih dari 30 ditolak saat disimpan", async () => {
    const input = [...(await masterInput()), custom(20), custom(15, "Inisiatif digitalisasi arsip")];
    await expect(saveSheetItems(db, sheetId, dewiId, input)).rejects.toThrow(/custom 35, maksimal 30/);
  });

  it("item custom yang tidak dikirim lagi ikut terhapus", async () => {
    await saveSheetItems(db, sheetId, dewiId, await masterInput());
    expect((await items()).filter((i) => i.source === "CUSTOM")).toHaveLength(0);
  });

  it("reset mengosongkan isian dan undo mengembalikannya persis", async () => {
    const before = await items();
    await resetSheet(db, sheetId, dewiId, DEWI_USER);
    expect((await items()).every((i) => i.actual === null)).toBe(true);
    expect(await canUndoReset(db, sheetId)).toBe(true);

    await undoReset(db, sheetId, dewiId, DEWI_USER);
    const after = await items();
    expect(after.map((i) => [i.name, num(i.weight), num(i.actual)])).toEqual(before.map((i) => [i.name, num(i.weight), num(i.actual)]));
    expect(await canUndoReset(db, sheetId)).toBe(false);

    const history = await db.approvalHistory.findMany({ where: { sheetId }, orderBy: { id: "desc" }, take: 2 });
    expect(history.map((h) => h.action)).toEqual(["UNDO_RESET", "RESET"]);
  });

  it("undo tidak tersedia lagi setelah ada perubahan berikutnya", async () => {
    await resetSheet(db, sheetId, dewiId, DEWI_USER);
    await saveSheetItems(db, sheetId, dewiId, await masterInput());
    expect(await canUndoReset(db, sheetId)).toBe(false);
    await expect(undoReset(db, sheetId, dewiId, DEWI_USER)).rejects.toThrow(/Tidak ada reset/);
  });

  it("submit ditolak bila ada realisasi kosong", async () => {
    await saveSheetItems(db, sheetId, dewiId, await masterInput({ 0: { actual: null } }));
    await expect(submitSheet(db, sheetId, dewiId, DEWI_USER)).rejects.toThrow(/Realisasi belum diisi/);
  });

  it("submit memindahkan lembar ke atasan 1, mencatat riwayat, dan memberi notifikasi ke atasan 1", async () => {
    // Bagi ulang bobot dua item pertama: total tetap 100.
    const current = await masterInput();
    const input = await masterInput({ 0: { weight: current[0].weight + 5 }, 1: { weight: current[1].weight - 5 } });
    await saveSheetItems(db, sheetId, dewiId, input);
    await submitSheet(db, sheetId, dewiId, DEWI_USER);

    const sheet = await db.kpiSheet.findUniqueOrThrow({ where: { id: sheetId }, include: { approver1: true } });
    expect(sheet.status).toBe("APPROVAL_1");
    expect(sheet.submittedAt).not.toBeNull();

    const last = await db.approvalHistory.findFirstOrThrow({ where: { sheetId }, orderBy: { id: "desc" } });
    expect(last).toMatchObject({ action: "SUBMIT", fromStatus: "SELF_ASSESSMENT", toStatus: "APPROVAL_1", actorId: DEWI_USER });

    const note = await db.notification.findFirst({ where: { userId: sheet.approver1!.userId!, link: `/approvals/${sheetId}` } });
    expect(note?.title).toBe("Lembar KPI menunggu persetujuan");
  });

  it("lembar yang sudah disubmit tidak bisa diubah lagi oleh pegawai", async () => {
    await expect(saveSheetItems(db, sheetId, dewiId, await masterInput())).rejects.toThrow(/sedang diperiksa/);
    await expect(resetSheet(db, sheetId, dewiId, DEWI_USER)).rejects.toThrow(/sedang diperiksa/);
  });
});
