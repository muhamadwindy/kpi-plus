import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { writeAudit } from "@/lib/db/queries/audit";
import type { Db } from "@/lib/db/types";
import { LEVEL_ORDER, validateParent } from "@/lib/domain/org";
import { type ListRow, toListRow, MasterError, type MasterHandler, mustExist } from "./common";

// Enum Postgres diurutkan sesuai urutan deklarasinya: DIREKTORAT, DIVISI, BAGIAN.
async function select(db: Db, where?: Prisma.OrgUnitWhereInput) {
  const rows = await db.orgUnit.findMany({
    include: { parent: { select: { code: true } } },
    where,
    orderBy: [{ level: "asc" }, { code: "asc" }],
  });
  return rows.map((u) => ({ id: u.id, code: u.code, name: u.name, level: u.level, parent_code: u.parent?.code ?? null }));
}

const toRow = (row: Awaited<ReturnType<typeof select>>[number]): ListRow => toListRow(row);

export const orgUnitsHandler: MasterHandler<"org-units"> = {
  async list(db) {
    return (await select(db)).map(toRow);
  },

  async save(db, row, id, actorId) {
    const [existing] = await select(db, id ? { id } : { code: row.code });
    if (id && !existing) throw new MasterError("Data tidak ditemukan");

    let parentId: number | null = null;
    let parentLevel: (typeof row)["level"] | null = null;
    if (row.parent_code) {
      const p = await db.orgUnit.findUnique({ where: { code: row.parent_code } });
      const found = mustExist(p ?? undefined, `Unit induk "${row.parent_code}" tidak ditemukan`, "parent_code");
      if (existing && found.id === existing.id) throw new MasterError("Unit tidak boleh menjadi induk dirinya sendiri", "parent_code");
      parentId = found.id;
      parentLevel = found.level;
    }
    const hierarchyError = validateParent(row.level, parentLevel);
    if (hierarchyError) throw new MasterError(hierarchyError, "parent_code");

    const data = { code: row.code, name: row.name, level: row.level, parentId };
    if (existing) {
      await db.orgUnit.update({ where: { id: existing.id }, data });
      await writeAudit(db, { actorId, entity: "org-units", entityId: existing.id, before: toRow(existing), after: row });
      return "updated";
    }
    const inserted = await db.orgUnit.create({ data, select: { id: true } });
    await writeAudit(db, { actorId, entity: "org-units", entityId: inserted.id, before: null, after: row });
    return "inserted";
  },

  async remove(db, id, actorId) {
    const [existing] = await select(db, { id });
    if (!existing) throw new MasterError("Data tidak ditemukan");
    const child = await db.orgUnit.findFirst({ select: { id: true }, where: { parentId: id } });
    const pos = await db.position.findFirst({ select: { id: true }, where: { orgUnitId: id } });
    if (child || pos) throw new MasterError("Unit masih punya sub-unit atau posisi. Pindahkan dulu.");
    await db.orgUnit.delete({ where: { id } });
    await writeAudit(db, { actorId, entity: "org-units", entityId: id, before: toRow(existing), after: null });
  },

  sortForImport(rows) {
    return [...rows].sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
  },
};
