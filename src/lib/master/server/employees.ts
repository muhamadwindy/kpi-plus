import "server-only";
import { hashPassword } from "better-auth/crypto";
import { and, asc, eq, ne, or } from "drizzle-orm";
import { writeAudit } from "@/lib/db/queries/audit";
import { account, approvalRoutes, employees, kpiSheets, positions, user } from "@/lib/db/schema";
import { DEMO_PASSWORD } from "@/lib/db/seed/master";
import type { Db } from "@/lib/db/types";
import { type ListRow, toListRow, MasterError, type MasterHandler, mustExist } from "./common";

async function select(db: Db, where?: { id?: number; nip?: string }) {
  return db
    .select({
      id: employees.id,
      nip: employees.nip,
      name: employees.name,
      email: employees.email,
      position_code: positions.code,
      join_date: employees.joinDate,
      is_active: employees.isActive,
      userId: employees.userId,
    })
    .from(employees)
    .leftJoin(positions, eq(positions.id, employees.positionId))
    .where(where?.id ? eq(employees.id, where.id) : where?.nip ? eq(employees.nip, where.nip) : undefined)
    .orderBy(asc(employees.nip));
}

const toRow = (row: Awaited<ReturnType<typeof select>>[number]): ListRow => toListRow(row, ["userId"]);

/** Setiap pegawai punya satu akun login; nama dan email ikut disinkronkan. */
async function syncUser(db: Db, row: { name: string; email: string }, userId: string | null) {
  const [taken] = await db
    .select({ id: user.id })
    .from(user)
    .where(userId ? and(eq(user.email, row.email), ne(user.id, userId)) : eq(user.email, row.email));
  if (taken) throw new MasterError("Email sudah dipakai akun lain", "email");

  if (userId) {
    await db.update(user).set({ name: row.name, email: row.email }).where(eq(user.id, userId));
    return userId;
  }
  const id = crypto.randomUUID();
  await db.insert(user).values({ id, name: row.name, email: row.email, emailVerified: true });
  await db.insert(account).values({
    id: crypto.randomUUID(),
    accountId: id,
    providerId: "credential",
    userId: id,
    password: await hashPassword(DEMO_PASSWORD),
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
      const [pos] = await db.select({ id: positions.id }).from(positions).where(eq(positions.code, row.position_code));
      positionId = mustExist(pos, `Posisi "${row.position_code}" tidak ditemukan`, "position_code").id;
    }

    const userId = await syncUser(db, row, existing?.userId ?? null);
    const values = {
      nip: row.nip,
      name: row.name,
      email: row.email,
      positionId,
      userId,
      joinDate: row.join_date,
      isActive: row.is_active,
    };

    if (existing) {
      await db.update(employees).set(values).where(eq(employees.id, existing.id));
      await writeAudit(db, { actorId, entity: "employees", entityId: existing.id, before: toRow(existing), after: row });
      return "updated";
    }
    const [inserted] = await db.insert(employees).values(values).returning({ id: employees.id });
    await writeAudit(db, { actorId, entity: "employees", entityId: inserted.id, before: null, after: row });
    return "inserted";
  },

  async remove(db, id, actorId) {
    const [existing] = await select(db, { id });
    if (!existing) throw new MasterError("Data tidak ditemukan");

    const [owner] = existing.userId
      ? await db.select({ role: user.role }).from(user).where(eq(user.id, existing.userId))
      : [];
    if (owner?.role === "admin") throw new MasterError("Akun admin tidak bisa dihapus.");

    const [sheet] = await db
      .select({ id: kpiSheets.id })
      .from(kpiSheets)
      .where(or(eq(kpiSheets.employeeId, id), eq(kpiSheets.approver1Id, id), eq(kpiSheets.approver2Id, id)))
      .limit(1);
    const [route] = await db
      .select({ id: approvalRoutes.id })
      .from(approvalRoutes)
      .where(or(eq(approvalRoutes.employeeId, id), eq(approvalRoutes.approver1Id, id), eq(approvalRoutes.approver2Id, id)))
      .limit(1);
    if (sheet || route) {
      throw new MasterError("Pegawai sudah punya riwayat lembar KPI atau rute approval. Nonaktifkan saja.");
    }

    await db.delete(employees).where(eq(employees.id, id));
    if (existing.userId) await db.delete(user).where(eq(user.id, existing.userId));
    await writeAudit(db, { actorId, entity: "employees", entityId: id, before: toRow(existing), after: null });
  },
};
