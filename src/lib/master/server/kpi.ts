import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { num } from "@/lib/db/convert";
import { writeAudit } from "@/lib/db/queries/audit";
import type { Db } from "@/lib/db/types";
import { type ListRow, toListRow, MasterError, type MasterHandler } from "./common";

async function select(db: Db, where?: Prisma.KpiMasterWhereInput) {
  const rows = await db.kpiMaster.findMany({ where, orderBy: { code: "asc" } });
  return rows.map((k) => ({
    id: k.id,
    code: k.code,
    name: k.name,
    perspective: k.perspective,
    unit: k.unit,
    polarity: k.polarity,
    default_target: num(k.defaultTarget),
    description: k.description,
  }));
}

const toRow = (row: Awaited<ReturnType<typeof select>>[number]): ListRow => toListRow(row);

export const kpiHandler: MasterHandler<"kpi"> = {
  async list(db) {
    return (await select(db)).map(toRow);
  },

  async save(db, row, id, actorId) {
    const [existing] = await select(db, id ? { id } : { code: row.code });
    if (id && !existing) throw new MasterError("Data tidak ditemukan");

    const data = {
      code: row.code,
      name: row.name,
      perspective: row.perspective,
      unit: row.unit,
      polarity: row.polarity,
      defaultTarget: row.default_target,
      description: row.description,
    };
    // Lembar yang sudah di-generate menyimpan salinan sendiri, jadi perubahan di sini tidak mengubahnya.
    if (existing) {
      await db.kpiMaster.update({ where: { id: existing.id }, data });
      await writeAudit(db, { actorId, entity: "kpi", entityId: existing.id, before: toRow(existing), after: row });
      return "updated";
    }
    const inserted = await db.kpiMaster.create({ data, select: { id: true } });
    await writeAudit(db, { actorId, entity: "kpi", entityId: inserted.id, before: null, after: row });
    return "inserted";
  },

  async remove(db, id, actorId) {
    const [existing] = await select(db, { id });
    if (!existing) throw new MasterError("Data tidak ditemukan");
    const mapping = await db.positionKpi.findFirst({ select: { id: true }, where: { kpiId: id } });
    if (mapping) throw new MasterError("KPI masih dipetakan ke posisi. Hapus mapping-nya dulu.");
    // Item lembar lama tetap utuh (kpi_id menjadi null), karena nama/target sudah disalin.
    await db.kpiSheetItem.updateMany({ where: { kpiId: id }, data: { kpiId: null } });
    await db.kpiMaster.delete({ where: { id } });
    await writeAudit(db, { actorId, entity: "kpi", entityId: id, before: toRow(existing), after: null });
  },
};
