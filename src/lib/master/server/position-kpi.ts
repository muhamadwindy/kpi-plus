import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { writeAudit } from "@/lib/db/queries/audit";
import { kpiMaster, positionKpi, positions } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { type ListRow, toListRow, MasterError, type MasterHandler, mustExist } from "./common";

async function select(db: Db, where?: { id?: number; positionId?: number; kpiId?: number }) {
  return db
    .select({
      id: positionKpi.id,
      position_code: positions.code,
      kpi_code: kpiMaster.code,
      weight: positionKpi.weight,
      target: positionKpi.target,
    })
    .from(positionKpi)
    .innerJoin(positions, eq(positions.id, positionKpi.positionId))
    .innerJoin(kpiMaster, eq(kpiMaster.id, positionKpi.kpiId))
    .where(
      where?.id
        ? eq(positionKpi.id, where.id)
        : where?.positionId && where.kpiId
          ? and(eq(positionKpi.positionId, where.positionId), eq(positionKpi.kpiId, where.kpiId))
          : undefined,
    )
    .orderBy(asc(positions.code), asc(kpiMaster.code));
}

const toRow = (row: Awaited<ReturnType<typeof select>>[number]): ListRow => toListRow(row);

export const positionKpiHandler: MasterHandler<"position-kpi"> = {
  async list(db) {
    return (await select(db)).map(toRow);
  },

  async save(db, row, id, actorId) {
    const [pos] = await db.select({ id: positions.id }).from(positions).where(eq(positions.code, row.position_code));
    const positionId = mustExist(pos, `Posisi "${row.position_code}" tidak ditemukan`, "position_code").id;
    const [kpi] = await db.select({ id: kpiMaster.id }).from(kpiMaster).where(eq(kpiMaster.code, row.kpi_code));
    const kpiId = mustExist(kpi, `KPI "${row.kpi_code}" tidak ditemukan`, "kpi_code").id;

    const [existing] = await select(db, id ? { id } : { positionId, kpiId });
    if (id && !existing) throw new MasterError("Data tidak ditemukan");

    const values = { positionId, kpiId, weight: row.weight, target: row.target };
    if (existing) {
      await db.update(positionKpi).set(values).where(eq(positionKpi.id, existing.id));
      await writeAudit(db, { actorId, entity: "position-kpi", entityId: existing.id, before: toRow(existing), after: row });
      return "updated";
    }
    const [inserted] = await db.insert(positionKpi).values(values).returning({ id: positionKpi.id });
    await writeAudit(db, { actorId, entity: "position-kpi", entityId: inserted.id, before: null, after: row });
    return "inserted";
  },

  async remove(db, id, actorId) {
    const [existing] = await select(db, { id });
    if (!existing) throw new MasterError("Data tidak ditemukan");
    await db.delete(positionKpi).where(eq(positionKpi.id, id));
    await writeAudit(db, { actorId, entity: "position-kpi", entityId: id, before: toRow(existing), after: null });
  },
};
