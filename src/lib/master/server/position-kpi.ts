import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { num } from "@/lib/db/convert";
import { writeAudit } from "@/lib/db/queries/audit";
import type { Db } from "@/lib/db/types";
import { type ListRow, toListRow, MasterError, type MasterHandler, mustExist } from "./common";

async function select(db: Db, where?: Prisma.PositionKpiWhereInput) {
  const rows = await db.positionKpi.findMany({
    include: { position: { select: { code: true } }, kpi: { select: { code: true } } },
    where,
    orderBy: [{ position: { code: "asc" } }, { kpi: { code: "asc" } }],
  });
  return rows.map((m) => ({
    id: m.id,
    position_code: m.position.code,
    kpi_code: m.kpi.code,
    weight: num(m.weight),
    target: num(m.target),
  }));
}

const toRow = (row: Awaited<ReturnType<typeof select>>[number]): ListRow => toListRow(row);

export const positionKpiHandler: MasterHandler<"position-kpi"> = {
  async list(db) {
    return (await select(db)).map(toRow);
  },

  async save(db, row, id, actorId) {
    const pos = await db.position.findUnique({ select: { id: true }, where: { code: row.position_code } });
    const positionId = mustExist(pos ?? undefined, `Posisi "${row.position_code}" tidak ditemukan`, "position_code").id;
    const kpi = await db.kpiMaster.findUnique({ select: { id: true }, where: { code: row.kpi_code } });
    const kpiId = mustExist(kpi ?? undefined, `KPI "${row.kpi_code}" tidak ditemukan`, "kpi_code").id;

    const [existing] = await select(db, id ? { id } : { positionId, kpiId });
    if (id && !existing) throw new MasterError("Data tidak ditemukan");

    const data = { positionId, kpiId, weight: row.weight, target: row.target };
    if (existing) {
      await db.positionKpi.update({ where: { id: existing.id }, data });
      await writeAudit(db, { actorId, entity: "position-kpi", entityId: existing.id, before: toRow(existing), after: row });
      return "updated";
    }
    const inserted = await db.positionKpi.create({ data, select: { id: true } });
    await writeAudit(db, { actorId, entity: "position-kpi", entityId: inserted.id, before: null, after: row });
    return "inserted";
  },

  async remove(db, id, actorId) {
    const [existing] = await select(db, { id });
    if (!existing) throw new MasterError("Data tidak ditemukan");
    await db.positionKpi.delete({ where: { id } });
    await writeAudit(db, { actorId, entity: "position-kpi", entityId: id, before: toRow(existing), after: null });
  },
};
