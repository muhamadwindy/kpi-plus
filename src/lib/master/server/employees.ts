import "server-only";
import { hashPassword } from "better-auth/crypto";
import type { Prisma } from "@/generated/prisma/client";
import { fromDateString, toDateString } from "@/lib/db/convert";
import { writeAudit } from "@/lib/db/queries/audit";
import { demoPassword } from "@/lib/db/seed/master";
import type { Db } from "@/lib/db/types";
import { type ListRow, toListRow, MasterError, type MasterHandler, mustExist } from "./common";

async function select(db: Db, where?: Prisma.EmployeeWhereInput) {
  const rows = await db.employee.findMany({
    include: { position: { select: { code: true } } },
    where,
    orderBy: { nip: "asc" },
  });
  return rows.map((e) => ({
    id: e.id,
    nip: e.nip,
    name: e.name,
    email: e.email,
    position_code: e.position?.code ?? null,
    join_date: toDateString(e.joinDate),
    is_active: e.isActive,
    userId: e.userId,
  }));
}

const toRow = (row: Awaited<ReturnType<typeof select>>[number]): ListRow => toListRow(row, ["userId"]);

/** Setiap pegawai punya satu akun login; nama dan email ikut disinkronkan. */
async function syncUser(db: Db, row: { name: string; email: string }, userId: string | null) {
  const taken = await db.user.findFirst({
    select: { id: true },
    where: userId ? { email: row.email, id: { not: userId } } : { email: row.email },
  });
  if (taken) throw new MasterError("Email sudah dipakai akun lain", "email");

  if (userId) {
    await db.user.update({ where: { id: userId }, data: { name: row.name, email: row.email } });
    return userId;
  }
  const id = crypto.randomUUID();
  await db.user.create({ data: { id, name: row.name, email: row.email, emailVerified: true } });
  await db.account.create({
    data: {
      id: crypto.randomUUID(),
      accountId: id,
      providerId: "credential",
      userId: id,
      password: await hashPassword(demoPassword()),
    },
  });
  return id;
}

export const employeesHandler: MasterHandler<"employees"> = {
  async list(db) {
    return (await select(db)).map(toRow);
  },

  async save(db, row, id, actorId) {
    const [existing] = await select(db, id ? { id } : { nip: row.nip });
    if (id && !existing) throw new MasterError("Data tidak ditemukan");

    let positionId: number | null = null;
    if (row.position_code) {
      const pos = await db.position.findUnique({ select: { id: true }, where: { code: row.position_code } });
      positionId = mustExist(pos ?? undefined, `Posisi "${row.position_code}" tidak ditemukan`, "position_code").id;
    }

    const userId = await syncUser(db, row, existing?.userId ?? null);
    const data = {
      nip: row.nip,
      name: row.name,
      email: row.email,
      positionId,
      userId,
      joinDate: fromDateString(row.join_date),
      isActive: row.is_active,
    };

    if (existing) {
      await db.employee.update({ where: { id: existing.id }, data });
      await writeAudit(db, { actorId, entity: "employees", entityId: existing.id, before: toRow(existing), after: row });
      return "updated";
    }
    const inserted = await db.employee.create({ data, select: { id: true } });
    await writeAudit(db, { actorId, entity: "employees", entityId: inserted.id, before: null, after: row });
    return "inserted";
  },

  async remove(db, id, actorId) {
    const [existing] = await select(db, { id });
    if (!existing) throw new MasterError("Data tidak ditemukan");

    const owner = existing.userId
      ? await db.user.findUnique({ select: { role: true }, where: { id: existing.userId } })
      : null;
    if (owner?.role === "admin") throw new MasterError("Akun admin tidak bisa dihapus.");

    const sheet = await db.kpiSheet.findFirst({
      select: { id: true },
      where: { OR: [{ employeeId: id }, { approver1Id: id }, { approver2Id: id }] },
    });
    const route = await db.approvalRoute.findFirst({
      select: { id: true },
      where: { OR: [{ employeeId: id }, { approver1Id: id }, { approver2Id: id }] },
    });
    if (sheet || route) {
      throw new MasterError("Pegawai sudah punya riwayat lembar KPI atau rute approval. Nonaktifkan saja.");
    }

    await db.employee.delete({ where: { id } });
    if (existing.userId) await db.user.delete({ where: { id: existing.userId } });
    await writeAudit(db, { actorId, entity: "employees", entityId: id, before: toRow(existing), after: null });
  },
};
