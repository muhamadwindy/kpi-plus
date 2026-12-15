import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { fromDateString, num } from "@/lib/db/convert";
import { notify } from "@/lib/db/queries/notify";
import type { Db } from "@/lib/db/types";
import { todayJakarta } from "@/lib/domain/delegation";
import { isPeriodLocked } from "@/lib/domain/period";
import { gradeLabel, scoreItem, sheetScore } from "@/lib/domain/scoring";
import { checkWeights } from "@/lib/domain/weights";
import { EDITABLE_BY_EMPLOYEE, nextStatus } from "@/lib/domain/workflow";
import { MasterError } from "@/lib/master/server/common";
import type { SheetItemInput } from "@/lib/validation/sheet";

// Logika lembar KPI dari sisi pegawai: simpan isian, reset/undo, bukti dukung, dan submit.
// Semua fungsi menerima `employeeId` pemilik lembar; lembar milik orang lain diperlakukan sebagai tidak ada.

type ItemRow = Prisma.KpiSheetItemGetPayload<object>;

async function loadOwnSheet(db: Db, sheetId: number, employeeId: number) {
  const sheet = await db.kpiSheet.findUnique({
    where: { id: sheetId },
    include: { period: true, items: { orderBy: { id: "asc" } }, employee: { select: { name: true } } },
  });
  if (!sheet || sheet.employeeId !== employeeId) throw new MasterError("Lembar tidak ditemukan");
  return sheet;
}

/** Lembar yang bisa diubah pegawai: status self assessment/dikembalikan dan periode belum ditutup. */
async function loadEditableSheet(db: Db, sheetId: number, employeeId: number) {
  const sheet = await loadOwnSheet(db, sheetId, employeeId);
  if (isPeriodLocked(sheet.period.status)) throw new MasterError("Periode sudah ditutup. Lembar tidak bisa diubah.");
  if (!EDITABLE_BY_EMPLOYEE.includes(sheet.status)) {
    throw new MasterError("Lembar sedang diperiksa atasan atau sudah selesai, jadi tidak bisa diubah.");
  }
  return sheet;
}

const scored = (item: { polarity: ItemRow["polarity"]; target: number; actual: number | null; weight: number }) =>
  scoreItem(item);

/** Hitung ulang skor lembar dari item di DB dan simpan. */
async function refreshSheetScore(db: Db, sheetId: number) {
  const items = await db.kpiSheetItem.findMany({ where: { sheetId } });
  const score = sheetScore(
    items.map((i) => ({ polarity: i.polarity, target: num(i.target), actual: num(i.actual), weight: num(i.weight) })),
  );
  await db.kpiSheet.update({
    where: { id: sheetId },
    data: { score, gradeLabel: score === null ? null : gradeLabel(score) },
  });
  return score;
}

/** Undo reset hanya berlaku sampai ada perubahan berikutnya. */
async function dropSnapshots(db: Db, sheetId: number) {
  await db.sheetSnapshot.deleteMany({ where: { sheetId } });
}

/**
 * Simpan seluruh isian lembar sekaligus. Item master hanya boleh diubah bobot dan realisasinya;
 * item custom bisa ditambah, diubah, dan dihapus. Total bobot boleh belum 100 (simpan sementara),
 * tapi bobot per item dan total custom harus sudah sesuai aturan.
 */
export async function saveSheetItems(db: Db, sheetId: number, employeeId: number, input: SheetItemInput[]) {
  const sheet = await loadEditableSheet(db, sheetId, employeeId);
  const byId = new Map(sheet.items.map((i) => [i.id, i]));

  const masterIds = sheet.items.filter((i) => i.source === "MASTER").map((i) => i.id);
  const sentMaster = input.filter((i) => i.source === "MASTER").map((i) => i.id);
  if (sentMaster.length !== masterIds.length || !masterIds.every((id) => sentMaster.includes(id))) {
    throw new MasterError("Item dari master tidak boleh ditambah atau dihapus. Muat ulang halaman lalu coba lagi.");
  }
  for (const item of input) {
    if (item.source === "CUSTOM" && item.id !== null && byId.get(item.id)?.source !== "CUSTOM") {
      throw new MasterError("Item custom tidak ditemukan. Muat ulang halaman lalu coba lagi.");
    }
  }

  const check = checkWeights(input);
  if (!check.canSave) throw new MasterError([...check.itemErrors.values()][0] ?? check.customError!);

  // Item custom yang tidak dikirim lagi berarti dihapus.
  const keptCustom = new Set(input.flatMap((i) => (i.source === "CUSTOM" && i.id !== null ? [i.id] : [])));
  const removed = sheet.items.filter((i) => i.source === "CUSTOM" && !keptCustom.has(i.id));
  if (removed.length) await db.kpiSheetItem.deleteMany({ where: { id: { in: removed.map((i) => i.id) } } });

  for (const item of input) {
    if (item.source === "MASTER") {
      const current = byId.get(item.id)!;
      const values = { polarity: current.polarity, target: num(current.target), actual: item.actual, weight: item.weight };
      await db.kpiSheetItem.update({
        where: { id: item.id },
        data: { weight: item.weight, actual: item.actual, ...scored(values) },
      });
      continue;
    }
    const data = {
      name: item.name,
      perspective: item.perspective,
      unit: item.unit,
      polarity: item.polarity,
      weight: item.weight,
      target: item.target,
      actual: item.actual,
      ...scored(item),
    };
    if (item.id === null) await db.kpiSheetItem.create({ data: { ...data, sheetId, source: "CUSTOM" } });
    else await db.kpiSheetItem.update({ where: { id: item.id }, data });
  }

  await refreshSheetScore(db, sheetId);
  await dropSnapshots(db, sheetId);
  return { removedEvidence: removed.flatMap((i) => (i.evidenceUrl ? [i.evidenceUrl] : [])) };
}

type SnapshotItem = {
  kpiId: number | null;
  source: ItemRow["source"];
  name: string;
  perspective: ItemRow["perspective"];
  unit: string;
  polarity: ItemRow["polarity"];
  weight: number;
  target: number;
  actual: number | null;
  achievement: number | null;
  score: number | null;
  evidenceUrl: string | null;
  reviewerNote: string | null;
};

/**
 * Kosongkan realisasi dan bukti, hapus item custom, dan kembalikan bobot master ke bawaan posisi.
 * Kondisi sebelumnya disimpan ke snapshot supaya bisa di-undo.
 */
export async function resetSheet(db: Db, sheetId: number, employeeId: number, actorId: string) {
  const sheet = await loadEditableSheet(db, sheetId, employeeId);

  const snapshot: SnapshotItem[] = sheet.items.map((i) => ({
    kpiId: i.kpiId,
    source: i.source,
    name: i.name,
    perspective: i.perspective,
    unit: i.unit,
    polarity: i.polarity,
    weight: num(i.weight),
    target: num(i.target),
    actual: num(i.actual),
    achievement: num(i.achievement),
    score: num(i.score),
    evidenceUrl: i.evidenceUrl,
    reviewerNote: i.reviewerNote,
  }));
  await dropSnapshots(db, sheetId);
  await db.sheetSnapshot.create({ data: { sheetId, createdBy: actorId, data: { items: snapshot } } });

  const defaults = await db.positionKpi.findMany({ where: { positionId: sheet.positionId } });
  const defaultWeight = new Map(defaults.map((d) => [d.kpiId, d.weight]));

  await db.kpiSheetItem.deleteMany({ where: { sheetId, source: "CUSTOM" } });
  for (const item of sheet.items.filter((i) => i.source === "MASTER")) {
    await db.kpiSheetItem.update({
      where: { id: item.id },
      data: {
        actual: null,
        achievement: null,
        score: null,
        evidenceUrl: null,
        weight: (item.kpiId !== null && defaultWeight.get(item.kpiId)) || item.weight,
      },
    });
  }
  await db.kpiSheet.update({ where: { id: sheetId }, data: { score: null, gradeLabel: null } });
  await db.approvalHistory.create({
    data: { sheetId, actorId, action: "RESET", fromStatus: sheet.status, toStatus: sheet.status },
  });
}

/** Kembalikan isian dari snapshot reset terakhir. */
export async function undoReset(db: Db, sheetId: number, employeeId: number, actorId: string) {
  const sheet = await loadEditableSheet(db, sheetId, employeeId);
  const snapshot = await db.sheetSnapshot.findFirst({ where: { sheetId }, orderBy: { id: "desc" } });
  if (!snapshot) throw new MasterError("Tidak ada reset yang bisa dibatalkan. Undo hanya berlaku sebelum ada perubahan lain.");

  const { items } = snapshot.data as { items: SnapshotItem[] };
  await db.kpiSheetItem.deleteMany({ where: { sheetId } });
  await db.kpiSheetItem.createMany({ data: items.map((i) => ({ ...i, sheetId })) });
  await refreshSheetScore(db, sheetId);
  await dropSnapshots(db, sheetId);
  await db.approvalHistory.create({
    data: { sheetId, actorId, action: "UNDO_RESET", fromStatus: sheet.status, toStatus: sheet.status },
  });
}

export async function canUndoReset(db: Db, sheetId: number) {
  return (await db.sheetSnapshot.count({ where: { sheetId } })) > 0;
}

/** Pasang pathname bukti pada item; mengembalikan pathname lama supaya file lamanya bisa dihapus. */
export async function setEvidence(db: Db, sheetId: number, itemId: number, employeeId: number, pathname: string | null) {
  const sheet = await loadEditableSheet(db, sheetId, employeeId);
  const item = sheet.items.find((i) => i.id === itemId);
  if (!item) throw new MasterError("Indikator tidak ditemukan. Simpan lembar dulu sebelum mengunggah bukti.");
  await db.kpiSheetItem.update({ where: { id: itemId }, data: { evidenceUrl: pathname } });
  await dropSnapshots(db, sheetId);
  return item.evidenceUrl;
}

/** Atasan 1 lembar beserta pengganti yang sedang aktif (delegasi), untuk penerima notifikasi. */
export async function approverRecipients(db: Db, approverId: number | null) {
  if (approverId === null) return [];
  const today = fromDateString(todayJakarta());
  const [approver, delegations] = await Promise.all([
    db.employee.findUnique({ select: { userId: true }, where: { id: approverId } }),
    db.delegation.findMany({
      select: { delegate: { select: { userId: true } } },
      where: { approverId, startDate: { lte: today }, endDate: { gte: today } },
    }),
  ]);
  return [approver?.userId ?? null, ...delegations.map((d) => d.delegate.userId)];
}

/**
 * Kirim lembar ke atasan 1. Syarat: semua realisasi terisi dan aturan bobot terpenuhi (total tepat 100).
 * Atasan 1 (dan penggantinya bila sedang delegasi) mendapat notifikasi.
 */
export async function submitSheet(db: Db, sheetId: number, employeeId: number, actorId: string) {
  const sheet = await loadEditableSheet(db, sheetId, employeeId);
  const status = nextStatus(sheet.status, "SUBMIT", { hasApprover2: sheet.approver2Id !== null });

  const items = sheet.items.map((i) => ({ source: i.source, weight: num(i.weight), actual: num(i.actual), name: i.name }));
  if (items.length === 0) throw new MasterError("Lembar belum punya indikator.");
  const empty = items.filter((i) => i.actual === null);
  if (empty.length) {
    throw new MasterError(`Realisasi belum diisi untuk ${empty.length} indikator (mis. "${empty[0].name}").`);
  }
  const check = checkWeights(items);
  if (!check.ok) throw new MasterError([...check.itemErrors.values()][0] ?? check.errors[0]);

  const score = await refreshSheetScore(db, sheetId);
  await db.kpiSheet.update({ where: { id: sheetId }, data: { status, submittedAt: new Date() } });
  await dropSnapshots(db, sheetId);
  const resubmit = sheet.status === "REJECTED";
  await db.approvalHistory.create({
    data: { sheetId, actorId, action: "SUBMIT", fromStatus: sheet.status, toStatus: status, note: resubmit ? "Submit ulang setelah perbaikan" : null },
  });

  const recipients = await approverRecipients(db, sheet.approver1Id);
  await notify(
    db,
    recipients.map((userId) => ({
      userId,
      title: resubmit ? "Lembar KPI diperbaiki dan dikirim ulang" : "Lembar KPI menunggu persetujuan",
      body: `Lembar KPI ${sheet.period.year} ${sheet.employee.name} menunggu persetujuan Anda sebagai atasan 1.`,
      link: `/approvals/${sheetId}`,
    })),
  );
  return { score };
}
