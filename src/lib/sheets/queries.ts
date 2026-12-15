import "server-only";
import { num } from "@/lib/db/convert";
import { toPeriodRow } from "@/lib/db/queries/periods";
import type { Db } from "@/lib/db/types";

/** Lembar milik satu pegawai di semua periode, terbaru dulu. Lembar yang masih preview admin disembunyikan. */
export async function listOwnSheets(db: Db, employeeId: number) {
  const rows = await db.kpiSheet.findMany({
    where: { employeeId, status: { notIn: ["DRAFT", "PREVIEW"] } },
    select: {
      id: true,
      status: true,
      score: true,
      gradeLabel: true,
      submittedAt: true,
      period: { select: { year: true, name: true, status: true } },
      position: { select: { name: true } },
      _count: { select: { items: true } },
    },
    orderBy: { period: { year: "desc" } },
  });
  return rows.map((s) => ({ ...s, score: num(s.score), items: s._count.items }));
}

export type OwnSheetRow = Awaited<ReturnType<typeof listOwnSheets>>[number];

/** Detail satu lembar lengkap dengan item, atasan, dan alasan penolakan terakhir. */
export async function getSheetDetail(db: Db, sheetId: number) {
  const sheet = await db.kpiSheet.findUnique({
    where: { id: sheetId },
    include: {
      period: true,
      employee: { select: { name: true, nip: true } },
      position: { select: { name: true, orgUnit: { select: { name: true } } } },
      approver1: { select: { name: true } },
      approver2: { select: { name: true } },
      items: { orderBy: [{ source: "asc" }, { id: "asc" }] },
      history: {
        where: { action: "REJECT" },
        orderBy: { id: "desc" },
        take: 1,
        select: { note: true, createdAt: true, actor: { select: { name: true } } },
      },
      _count: { select: { snapshots: true } },
    },
  });
  if (!sheet || sheet.status === "DRAFT" || sheet.status === "PREVIEW") return null;

  const [lastReject] = sheet.history;
  return {
    id: sheet.id,
    employeeId: sheet.employeeId,
    approver1Id: sheet.approver1Id,
    approver2Id: sheet.approver2Id,
    status: sheet.status,
    score: num(sheet.score),
    gradeLabel: sheet.gradeLabel,
    submittedAt: sheet.submittedAt,
    period: toPeriodRow(sheet.period),
    employee: sheet.employee,
    position: sheet.position.name,
    unit: sheet.position.orgUnit.name,
    approver1: sheet.approver1?.name ?? null,
    approver2: sheet.approver2?.name ?? null,
    canUndo: sheet._count.snapshots > 0,
    // Alasan penolakan hanya relevan selama lembar masih berstatus dikembalikan.
    rejection:
      sheet.status === "REJECTED" && lastReject
        ? { note: lastReject.note, at: lastReject.createdAt, by: lastReject.actor?.name ?? null }
        : null,
    items: sheet.items.map((i) => ({
      id: i.id,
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
      hasEvidence: i.evidenceUrl !== null,
      reviewerNote: i.reviewerNote,
    })),
  };
}

export type SheetDetail = NonNullable<Awaited<ReturnType<typeof getSheetDetail>>>;
export type SheetDetailItem = SheetDetail["items"][number];
