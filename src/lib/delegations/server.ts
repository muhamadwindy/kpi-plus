import "server-only";
import { and, desc, eq, gte, lte } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { writeAudit } from "@/lib/db/queries/audit";
import { delegations, employees } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { MasterError } from "@/lib/master/server/common";

const approver = alias(employees, "approver");
const delegate = alias(employees, "delegate");

/** Daftar delegasi; approverId diisi untuk membatasi ke milik satu atasan. */
export async function listDelegations(db: Db, approverId?: number) {
  return db
    .select({
      id: delegations.id,
      approverId: delegations.approverId,
      approverName: approver.name,
      delegateId: delegations.delegateId,
      delegateName: delegate.name,
      startDate: delegations.startDate,
      endDate: delegations.endDate,
    })
    .from(delegations)
    .innerJoin(approver, eq(approver.id, delegations.approverId))
    .innerJoin(delegate, eq(delegate.id, delegations.delegateId))
    .where(approverId ? eq(delegations.approverId, approverId) : undefined)
    .orderBy(desc(delegations.startDate));
}

export type DelegationRow = Awaited<ReturnType<typeof listDelegations>>[number];

export async function createDelegation(
  db: Db,
  input: { approverId: number; delegateId: number; startDate: string; endDate: string },
  actorId: string,
) {
  const [person] = await db
    .select({ id: employees.id })
    .from(employees)
    .where(and(eq(employees.id, input.delegateId), eq(employees.isActive, true)));
  if (!person) throw new MasterError("Pengganti tidak ditemukan atau tidak aktif", "delegate_id");

  // Satu atasan hanya boleh punya satu delegasi di rentang tanggal yang sama.
  const [clash] = await db
    .select({ id: delegations.id })
    .from(delegations)
    .where(
      and(
        eq(delegations.approverId, input.approverId),
        lte(delegations.startDate, input.endDate),
        gte(delegations.endDate, input.startDate),
      ),
    )
    .limit(1);
  if (clash) throw new MasterError("Sudah ada delegasi lain di rentang tanggal ini", "start_date");

  const [row] = await db.insert(delegations).values(input).returning({ id: delegations.id });
  await writeAudit(db, { actorId, entity: "delegations", entityId: row.id, before: null, after: input });
}

/** approverId diisi jika yang menghapus adalah atasan itu sendiri (bukan admin). */
export async function deleteDelegation(db: Db, id: number, actorId: string, approverId?: number) {
  const [existing] = await db.select().from(delegations).where(eq(delegations.id, id));
  if (!existing || (approverId !== undefined && existing.approverId !== approverId)) {
    throw new MasterError("Delegasi tidak ditemukan");
  }
  await db.delete(delegations).where(eq(delegations.id, id));
  await writeAudit(db, { actorId, entity: "delegations", entityId: id, before: existing, after: null });
}
