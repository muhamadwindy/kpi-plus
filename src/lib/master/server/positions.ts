import "server-only";
import { asc, eq } from "drizzle-orm";
import { writeAudit } from "@/lib/db/queries/audit";
import { employees, kpiSheets, orgUnits, positions } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { type ListRow, toListRow, MasterError, type MasterHandler, mustExist } from "./common";

async function select(db: Db, where?: { id?: number; code?: string }) {
  return db
    .select({
      id: positions.id,
      code: positions.code,
      name: positions.name,
      org_unit_code: orgUnits.code,
      grade: positions.grade,
    })
    .from(positions)
    .innerJoin(orgUnits, eq(orgUnits.id, positions.orgUnitId))
    .where(where?.id ? eq(positions.id, where.id) : where?.code ? eq(positions.code, where.code) : undefined)
    .orderBy(asc(positions.code));
}

const toRow = (row: Awaited<ReturnType<typeof select>>[number]): ListRow => toListRow(row);

export const positionsHandler: MasterHandler<"positions"> = {
  async list(db) {
    return (await select(db)).map(toRow);
  },

  async save(db, row, id, actorId) {
    const [existing] = await select(db, id ? { id } : { code: row.code });
    if (id && !existing) throw new MasterError("Data tidak ditemukan");

    const [unit] = await db.select({ id: orgUnits.id }).from(orgUnits).where(eq(orgUnits.code, row.org_unit_code));
    const orgUnitId = mustExist(unit, `Unit "${row.org_unit_code}" tidak ditemukan`, "org_unit_code").id;
    const values = { code: row.code, name: row.name, orgUnitId, grade: row.grade };

    if (existing) {
      await db.update(positions).set(values).where(eq(positions.id, existing.id));
      await writeAudit(db, { actorId, entity: "positions", entityId: existing.id, before: toRow(existing), after: row });
      return "updated";
    }
    const [inserted] = await db.insert(positions).values(values).returning({ id: positions.id });
    await writeAudit(db, { actorId, entity: "positions", entityId: inserted.id, before: null, after: row });
    return "inserted";
  },

  async remove(db, id, actorId) {
    const [existing] = await select(db, { id });
    if (!existing) throw new MasterError("Data tidak ditemukan");
    const [emp] = await db.select({ id: employees.id }).from(employees).where(eq(employees.positionId, id)).limit(1);
    const [sheet] = await db.select({ id: kpiSheets.id }).from(kpiSheets).where(eq(kpiSheets.positionId, id)).limit(1);
    if (emp || sheet) throw new MasterError("Posisi masih dipakai pegawai atau lembar KPI.");
    await db.delete(positions).where(eq(positions.id, id));
    await writeAudit(db, { actorId, entity: "positions", entityId: id, before: toRow(existing), after: null });
  },
};
