import "server-only";
import { fromDateString, toDateString } from "@/lib/db/convert";
import { writeAudit } from "@/lib/db/queries/audit";
import type { Db } from "@/lib/db/types";
import { MasterError } from "@/lib/master/server/common";

/** Daftar delegasi; approverId diisi untuk membatasi ke milik satu atasan. */
export async function listDelegations(db: Db, approverId?: number) {
  const rows = await db.delegation.findMany({
    include: { approver: { select: { name: true } }, delegate: { select: { name: true } } },
    where: approverId ? { approverId } : undefined,
    orderBy: { startDate: "desc" },
  });
  return rows.map((d) => ({
    id: d.id,
    approverId: d.approverId,
    approverName: d.approver.name,
    delegateId: d.delegateId,
    delegateName: d.delegate.name,
    startDate: toDateString(d.startDate),
    endDate: toDateString(d.endDate),
  }));
}

export type DelegationRow = Awaited<ReturnType<typeof listDelegations>>[number];

export async function createDelegation(
  db: Db,
  input: { approverId: number; delegateId: number; startDate: string; endDate: string },
  actorId: string,
) {
  const person = await db.employee.findFirst({ select: { id: true }, where: { id: input.delegateId, isActive: true } });
  if (!person) throw new MasterError("Pengganti tidak ditemukan atau tidak aktif", "delegate_id");

  const startDate = fromDateString(input.startDate);
  const endDate = fromDateString(input.endDate);

  // Satu atasan hanya boleh punya satu delegasi di rentang tanggal yang sama.
  const clash = await db.delegation.findFirst({
    select: { id: true },
    where: { approverId: input.approverId, startDate: { lte: endDate }, endDate: { gte: startDate } },
  });
  if (clash) throw new MasterError("Sudah ada delegasi lain di rentang tanggal ini", "start_date");

  const row = await db.delegation.create({
    select: { id: true },
    data: { approverId: input.approverId, delegateId: input.delegateId, startDate, endDate },
  });
  await writeAudit(db, { actorId, entity: "delegations", entityId: row.id, before: null, after: input });
}

/** approverId diisi jika yang menghapus adalah atasan itu sendiri (bukan admin). */
export async function deleteDelegation(db: Db, id: number, actorId: string, approverId?: number) {
  const existing = await db.delegation.findUnique({ where: { id } });
  if (!existing || (approverId !== undefined && existing.approverId !== approverId)) {
    throw new MasterError("Delegasi tidak ditemukan");
  }
  await db.delegation.delete({ where: { id } });
  await writeAudit(db, {
    actorId,
    entity: "delegations",
    entityId: id,
    before: { ...existing, startDate: toDateString(existing.startDate), endDate: toDateString(existing.endDate) },
    after: null,
  });
}
