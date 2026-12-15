import "server-only";
import type { SheetStatus } from "@/lib/db/enums";
import { writeAudit } from "@/lib/db/queries/audit";
import { notify, type NewNotification } from "@/lib/db/queries/notify";
import type { Db } from "@/lib/db/types";
import { isPeriodLocked } from "@/lib/domain/period";
import { validateRoute } from "@/lib/domain/routing";
import { nextStatus, STATUS_LABEL } from "@/lib/domain/workflow";
import { MasterError } from "@/lib/master/server/common";
import { approverRecipients } from "./fill";

// Aksi admin pada lembar yang sedang berjalan. Keduanya tercatat di riwayat lembar dan
// memberi tahu pihak yang sekarang harus bertindak.

async function loadSheet(db: Db, sheetId: number) {
  const sheet = await db.kpiSheet.findUnique({
    where: { id: sheetId },
    include: {
      period: true,
      employee: { select: { name: true, userId: true } },
      approver1: { select: { name: true } },
      approver2: { select: { name: true } },
    },
  });
  if (!sheet) throw new MasterError("Lembar tidak ditemukan");
  if (isPeriodLocked(sheet.period.status)) throw new MasterError("Periode sudah ditutup. Buka kembali periodenya dulu.");
  return sheet;
}

/** Notifikasi untuk atasan yang harus bertindak pada status tertentu. */
async function stageRecipients(db: Db, status: SheetStatus, approver1Id: number | null, approver2Id: number | null) {
  if (status === "APPROVAL_1") return approverRecipients(db, approver1Id);
  if (status === "APPROVAL_2") return approverRecipients(db, approver2Id);
  return [];
}

/** Kembalikan lembar satu langkah, mis. APPROVAL_2 → APPROVAL_1. Alasan wajib. */
export async function rollbackSheet(db: Db, sheetId: number, actorId: string, reason: string) {
  const sheet = await loadSheet(db, sheetId);
  const status = nextStatus(sheet.status, "ROLLBACK", { hasApprover2: sheet.approver2Id !== null });

  await db.kpiSheet.update({ where: { id: sheetId }, data: { status } });
  await db.approvalHistory.create({
    data: { sheetId, actorId, action: "ROLLBACK", fromStatus: sheet.status, toStatus: status, note: reason },
  });
  await writeAudit(db, { actorId, entity: "kpi-sheets", entityId: sheetId, before: { status: sheet.status }, after: { status, reason } });

  const year = sheet.period.year;
  const messages: NewNotification[] = [];
  // Lembar yang kembali ke preview belum terlihat oleh pegawai, jadi pegawai tidak perlu diberi tahu.
  if (status !== "PREVIEW") {
    messages.push({
      userId: sheet.employee.userId,
      title: `Lembar KPI ${year} dimundurkan admin`,
      body: `Status kembali ke "${STATUS_LABEL[status]}". Alasan: ${reason}`,
      link: `/sheets/${sheetId}`,
    });
  }
  for (const userId of await stageRecipients(db, status, sheet.approver1Id, sheet.approver2Id)) {
    messages.push({
      userId,
      title: "Lembar KPI kembali menunggu persetujuan",
      body: `Admin memundurkan lembar ${sheet.employee.name}. Alasan: ${reason}`,
      link: `/approvals/${sheetId}`,
    });
  }
  await notify(db, messages);
  return { status };
}

/**
 * Ganti atasan 1/2 pada lembar yang sedang berjalan (rute approval periode tidak ikut berubah).
 * Atasan baru diberi tahu; bila lembar sedang menunggu di tahapnya, ia langsung bisa memutuskan.
 */
export async function changeApprovers(
  db: Db,
  sheetId: number,
  actorId: string,
  input: { approver1Id: number | null; approver2Id: number | null; reason: string },
) {
  const sheet = await loadSheet(db, sheetId);
  if (sheet.status === "PREVIEW" || sheet.status === "DRAFT") {
    throw new MasterError("Lembar masih di tahap preview. Ubah rute approval lalu generate ulang.");
  }
  if (sheet.status === "DONE") throw new MasterError("Lembar sudah selesai. Mundurkan workflow dulu bila perlu diperiksa ulang.");

  const error = validateRoute(sheet.employeeId, input.approver1Id, input.approver2Id);
  if (error) throw new MasterError(error, input.approver1Id === null ? "approver1_id" : "approver2_id");
  if (input.approver1Id === null) throw new MasterError("Atasan 1 wajib diisi", "approver1_id");
  if (sheet.status === "APPROVAL_2" && input.approver2Id === null) {
    throw new MasterError("Lembar sedang menunggu atasan 2, jadi atasan 2 tidak boleh dikosongkan. Mundurkan dulu ke atasan 1.", "approver2_id");
  }
  if (input.approver1Id === sheet.approver1Id && input.approver2Id === sheet.approver2Id) {
    throw new MasterError("Tidak ada perubahan atasan.");
  }

  const ids = [input.approver1Id, input.approver2Id].filter((id): id is number => id !== null);
  const people = await db.employee.findMany({ select: { id: true, name: true, isActive: true }, where: { id: { in: ids } } });
  const byId = new Map(people.map((p) => [p.id, p]));
  for (const [field, id] of [["approver1_id", input.approver1Id], ["approver2_id", input.approver2Id]] as const) {
    if (id !== null && !byId.get(id)?.isActive) throw new MasterError("Pegawai yang dipilih tidak aktif atau tidak ditemukan", field);
  }

  await db.kpiSheet.update({
    where: { id: sheetId },
    data: { approver1Id: input.approver1Id, approver2Id: input.approver2Id },
  });

  const name = (id: number | null) => (id === null ? "tidak ada" : (byId.get(id)?.name ?? "—"));
  const changes = [
    input.approver1Id !== sheet.approver1Id && `Atasan 1: ${sheet.approver1?.name ?? "tidak ada"} → ${name(input.approver1Id)}`,
    input.approver2Id !== sheet.approver2Id && `Atasan 2: ${sheet.approver2?.name ?? "tidak ada"} → ${name(input.approver2Id)}`,
  ].filter(Boolean);
  await db.approvalHistory.create({
    data: {
      sheetId,
      actorId,
      action: "CHANGE_APPROVER",
      fromStatus: sheet.status,
      toStatus: sheet.status,
      note: `${changes.join("; ")}. Alasan: ${input.reason}`,
    },
  });
  await writeAudit(db, {
    actorId,
    entity: "kpi-sheets",
    entityId: sheetId,
    before: { approver1Id: sheet.approver1Id, approver2Id: sheet.approver2Id },
    after: { approver1Id: input.approver1Id, approver2Id: input.approver2Id, reason: input.reason },
  });

  const year = sheet.period.year;
  const messages: NewNotification[] = [
    { userId: sheet.employee.userId, title: `Atasan lembar KPI ${year} diganti`, body: changes.join("; "), link: `/sheets/${sheetId}` },
  ];
  const waitingStage = sheet.status === "APPROVAL_1" ? 1 : sheet.status === "APPROVAL_2" ? 2 : null;
  for (const [stage, id, previous] of [
    [1, input.approver1Id, sheet.approver1Id],
    [2, input.approver2Id, sheet.approver2Id],
  ] as const) {
    if (id === null || id === previous) continue;
    const waiting = waitingStage === stage;
    for (const userId of await approverRecipients(db, id)) {
      messages.push({
        userId,
        title: waiting ? "Lembar KPI menunggu persetujuan" : `Anda ditunjuk sebagai atasan ${stage}`,
        body: waiting
          ? `Admin menunjuk Anda sebagai atasan ${stage} lembar KPI ${year} ${sheet.employee.name}, yang sekarang menunggu keputusan Anda.`
          : `Admin menunjuk Anda sebagai atasan ${stage} lembar KPI ${year} ${sheet.employee.name}.`,
        link: `/approvals/${sheetId}`,
      });
    }
  }
  await notify(db, messages);
}
