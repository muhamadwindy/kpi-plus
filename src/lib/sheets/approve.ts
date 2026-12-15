import "server-only";
import { fromDateString, num } from "@/lib/db/convert";
import { notify } from "@/lib/db/queries/notify";
import type { Db } from "@/lib/db/types";
import { todayJakarta } from "@/lib/domain/delegation";
import { isPeriodLocked } from "@/lib/domain/period";
import { nextStatus } from "@/lib/domain/workflow";
import { MasterError } from "@/lib/master/server/common";
import { approverRecipients } from "./fill";

// Persetujuan atasan. Atasan yang sedang mendelegasikan tetap berwenang; penggantinya ikut berwenang
// selama rentang delegasi.

/** Atasan asli yang sedang diwakili oleh `employeeId` hari ini (termasuk dirinya sendiri). */
export async function actingFor(db: Db, employeeId: number) {
  const today = fromDateString(todayJakarta());
  const delegations = await db.delegation.findMany({
    select: { approverId: true },
    where: { delegateId: employeeId, startDate: { lte: today }, endDate: { gte: today } },
  });
  return [employeeId, ...delegations.map((d) => d.approverId)];
}

/** Lembar yang sedang menunggu keputusan `employeeId` di tahap mana pun. */
async function loadForReview(db: Db, sheetId: number, employeeId: number) {
  const sheet = await db.kpiSheet.findUnique({
    where: { id: sheetId },
    include: { period: true, employee: { select: { name: true, userId: true } }, items: { select: { id: true } } },
  });
  if (!sheet) throw new MasterError("Lembar tidak ditemukan");

  const stage = sheet.status === "APPROVAL_1" ? sheet.approver1Id : sheet.status === "APPROVAL_2" ? sheet.approver2Id : null;
  const acting = await actingFor(db, employeeId);
  if (stage === null || !acting.includes(stage)) {
    throw new MasterError("Lembar ini tidak sedang menunggu persetujuan Anda.");
  }
  if (isPeriodLocked(sheet.period.status)) throw new MasterError("Periode sudah ditutup.");
  return sheet;
}

/**
 * Setujui lembar. Dari atasan 1 lanjut ke atasan 2 (atau langsung selesai bila tidak ada atasan 2).
 * Catatan per item dari penolakan sebelumnya dibersihkan karena sudah ditindaklanjuti.
 */
export async function approveSheet(db: Db, sheetId: number, employeeId: number, actorId: string, note: string | null) {
  const sheet = await loadForReview(db, sheetId, employeeId);
  const status = nextStatus(sheet.status, "APPROVE", { hasApprover2: sheet.approver2Id !== null });

  await db.kpiSheet.update({ where: { id: sheetId }, data: { status } });
  await db.kpiSheetItem.updateMany({ where: { sheetId }, data: { reviewerNote: null } });
  await db.approvalHistory.create({
    data: { sheetId, actorId, action: "APPROVE", fromStatus: sheet.status, toStatus: status, note },
  });

  const year = sheet.period.year;
  const ownerLink = `/sheets/${sheetId}`;
  if (status === "DONE") {
    const score = num(sheet.score);
    await notify(db, [
      {
        userId: sheet.employee.userId,
        title: `Lembar KPI ${year} disetujui final`,
        body: score === null ? "Penilaian KPI Anda sudah selesai." : `Penilaian selesai dengan skor ${score.toFixed(2)} (${sheet.gradeLabel}).`,
        link: ownerLink,
      },
    ]);
  } else {
    const next = await approverRecipients(db, sheet.approver2Id);
    await notify(db, [
      { userId: sheet.employee.userId, title: `Lembar KPI ${year} disetujui atasan 1`, body: "Lembar diteruskan ke atasan 2.", link: ownerLink },
      ...next.map((userId) => ({
        userId,
        title: "Lembar KPI menunggu persetujuan",
        body: `Lembar KPI ${year} ${sheet.employee.name} sudah disetujui atasan 1 dan menunggu persetujuan Anda sebagai atasan 2.`,
        link: `/approvals/${sheetId}`,
      })),
    ]);
  }
  return { status };
}

/**
 * Kembalikan lembar ke pegawai. Alasan wajib; catatan per item opsional dan menggantikan catatan lama.
 * Pegawai memperbaiki lalu submit ulang, dan pemeriksaan mulai lagi dari atasan 1.
 */
export async function rejectSheet(
  db: Db,
  sheetId: number,
  employeeId: number,
  actorId: string,
  reason: string,
  itemNotes: Record<number, string>,
) {
  const sheet = await loadForReview(db, sheetId, employeeId);
  const status = nextStatus(sheet.status, "REJECT", { hasApprover2: sheet.approver2Id !== null });

  const itemIds = new Set(sheet.items.map((i) => i.id));
  const notes = Object.entries(itemNotes).filter(([id, text]) => itemIds.has(Number(id)) && text.trim() !== "");

  await db.kpiSheet.update({ where: { id: sheetId }, data: { status } });
  await db.kpiSheetItem.updateMany({ where: { sheetId }, data: { reviewerNote: null } });
  for (const [id, text] of notes) {
    await db.kpiSheetItem.update({ where: { id: Number(id) }, data: { reviewerNote: text.trim() } });
  }
  await db.approvalHistory.create({
    data: { sheetId, actorId, action: "REJECT", fromStatus: sheet.status, toStatus: status, note: reason },
  });
  await notify(db, [
    {
      userId: sheet.employee.userId,
      title: `Lembar KPI ${sheet.period.year} dikembalikan`,
      body: notes.length ? `${reason} (${notes.length} indikator diberi catatan)` : reason,
      link: `/sheets/${sheetId}`,
    },
  ]);
  return { status };
}
