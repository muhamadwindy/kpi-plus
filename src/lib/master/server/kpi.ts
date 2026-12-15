import "server-only";
import { asc, eq } from "drizzle-orm";
import { writeAudit } from "@/lib/db/queries/audit";
import { kpiMaster, kpiSheetItems, positionKpi } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { type ListRow, toListRow, MasterError, type MasterHandler } from "./common";

async function select(db: Db, where?: { id?: number; code?: string }) {
  return db
    .select({
      id: kpiMaster.id,
      code: kpiMaster.code,
      name: kpiMaster.name,
      perspective: kpiMaster.perspective,
      unit: kpiMaster.unit,
      polarity: kpiMaster.polarity,
      default_target: kpiMaster.defaultTarget,
      description: kpiMaster.description,
    })
    .from(kpiMaster)
    .where(where?.id ? eq(kpiMaster.id, where.id) : where?.code ? eq(kpiMaster.code, where.code) : undefined)
    .orderBy(asc(kpiMaster.code));
}

const toRow = (row: Awaited<ReturnType<typeof select>>[number]): ListRow => toListRow(row);

export const kpiHandler: MasterHandler<"kpi"> = {
  async list(db) {
    return (await select(db)).map(toRow);
  },

  async save(db, row, id, actorId) {
    const [existing] = await select(db, id ? { id } : { code: row.code });
    if (id && !existing) throw new MasterError("Data tidak ditemukan");

    const values = {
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
      await db.update(kpiMaster).set(values).where(eq(kpiMaster.id, existing.id));
      await writeAudit(db, { actorId, entity: "kpi", entityId: existing.id, before: toRow(existing), after: row });
      return "updated";
    }
    const [inserted] = await db.insert(kpiMaster).values(values).returning({ id: kpiMaster.id });
    await writeAudit(db, { actorId, entity: "kpi", entityId: inserted.id, before: null, after: row });
    return "inserted";
  },

  async remove(db, id, actorId) {
    const [existing] = await select(db, { id });
    if (!existing) throw new MasterError("Data tidak ditemukan");
    const [mapping] = await db.select({ id: positionKpi.id }).from(positionKpi).where(eq(positionKpi.kpiId, id)).limit(1);
    if (mapping) throw new MasterError("KPI masih dipetakan ke posisi. Hapus mapping-nya dulu.");
    // Item lembar lama tetap utuh (kpi_id menjadi null), karena nama/target sudah disalin.
    await db.update(kpiSheetItems).set({ kpiId: null }).where(eq(kpiSheetItems.kpiId, id));
    await db.delete(kpiMaster).where(eq(kpiMaster.id, id));
    await writeAudit(db, { actorId, entity: "kpi", entityId: id, before: toRow(existing), after: null });
  },
};
