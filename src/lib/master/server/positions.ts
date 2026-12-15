import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { writeAudit } from "@/lib/db/queries/audit";
import type { Db } from "@/lib/db/types";
import { type ListRow, toListRow, MasterError, type MasterHandler, mustExist } from "./common";

async function select(db: Db, where?: Prisma.PositionWhereInput) {
  const rows = await db.position.findMany({
    include: { orgUnit: { select: { code: true } } },
    where,
    orderBy: { code: "asc" },
  });
  return rows.map((p) => ({ id: p.id, code: p.code, name: p.name, org_unit_code: p.orgUnit.code, grade: p.grade }));
}

const toRow = (row: Awaited<ReturnType<typeof select>>[number]): ListRow => toListRow(row);

export const positionsHandler: MasterHandler<"positions"> = {
  async list(db) {
    return (await select(db)).map(toRow);
  },

  async save(db, row, id, actorId) {
    const [existing] = await select(db, id ? { id } : { code: row.code });
    if (id && !existing) throw new MasterError("Data tidak ditemukan");

    const unit = await db.orgUnit.findUnique({ select: { id: true }, where: { code: row.org_unit_code } });
    const orgUnitId = mustExist(unit ?? undefined, `Unit "${row.org_unit_code}" tidak ditemukan`, "org_unit_code").id;
    const data = { code: row.code, name: row.name, orgUnitId, grade: row.grade };

    if (existing) {
      await db.position.update({ where: { id: existing.id }, data });
      await writeAudit(db, { actorId, entity: "positions", entityId: existing.id, before: toRow(existing), after: row });
      return "updated";
    }
    const inserted = await db.position.create({ data, select: { id: true } });
    await writeAudit(db, { actorId, entity: "positions", entityId: inserted.id, before: null, after: row });
    return "inserted";
  },

  async remove(db, id, actorId) {
    const [existing] = await select(db, { id });
    if (!existing) throw new MasterError("Data tidak ditemukan");
    const emp = await db.employee.findFirst({ select: { id: true }, where: { positionId: id } });
    const sheet = await db.kpiSheet.findFirst({ select: { id: true }, where: { positionId: id } });
    if (emp || sheet) throw new MasterError("Posisi masih dipakai pegawai atau lembar KPI.");
    await db.position.delete({ where: { id } });
    await writeAudit(db, { actorId, entity: "positions", entityId: id, before: toRow(existing), after: null });
  },
};
