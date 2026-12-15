import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { writeAudit } from "@/lib/db/queries/audit";
import { orgUnits, positions } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { LEVEL_ORDER, validateParent } from "@/lib/domain/org";
import { type ListRow, toListRow, MasterError, type MasterHandler, mustExist } from "./common";

const parent = alias(orgUnits, "parent");

async function select(db: Db, where?: { id?: number; code?: string }) {
  return db
    .select({
      id: orgUnits.id,
      code: orgUnits.code,
      name: orgUnits.name,
      level: orgUnits.level,
      parent_code: parent.code,
    })
    .from(orgUnits)
    .leftJoin(parent, eq(parent.id, orgUnits.parentId))
    .where(where?.id ? eq(orgUnits.id, where.id) : where?.code ? eq(orgUnits.code, where.code) : undefined)
    .orderBy(sql`case ${orgUnits.level} when 'DIREKTORAT' then 0 when 'DIVISI' then 1 else 2 end`, asc(orgUnits.code));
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
      const [p] = await db.select().from(orgUnits).where(eq(orgUnits.code, row.parent_code));
      const found = mustExist(p, `Unit induk "${row.parent_code}" tidak ditemukan`, "parent_code");
      if (existing && found.id === existing.id) throw new MasterError("Unit tidak boleh menjadi induk dirinya sendiri", "parent_code");
      parentId = found.id;
      parentLevel = found.level;
    }
    const hierarchyError = validateParent(row.level, parentLevel);
    if (hierarchyError) throw new MasterError(hierarchyError, "parent_code");

    const values = { code: row.code, name: row.name, level: row.level, parentId };
    if (existing) {
      await db.update(orgUnits).set(values).where(eq(orgUnits.id, existing.id));
      await writeAudit(db, { actorId, entity: "org-units", entityId: existing.id, before: toRow(existing), after: row });
      return "updated";
    }
    const [inserted] = await db.insert(orgUnits).values(values).returning({ id: orgUnits.id });
    await writeAudit(db, { actorId, entity: "org-units", entityId: inserted.id, before: null, after: row });
    return "inserted";
  },

  async remove(db, id, actorId) {
    const [existing] = await select(db, { id });
    if (!existing) throw new MasterError("Data tidak ditemukan");
    const [child] = await db.select({ id: orgUnits.id }).from(orgUnits).where(eq(orgUnits.parentId, id)).limit(1);
    const [pos] = await db.select({ id: positions.id }).from(positions).where(eq(positions.orgUnitId, id)).limit(1);
    if (child || pos) throw new MasterError("Unit masih punya sub-unit atau posisi. Pindahkan dulu.");
    await db.delete(orgUnits).where(eq(orgUnits.id, id));
    await writeAudit(db, { actorId, entity: "org-units", entityId: id, before: toRow(existing), after: null });
  },

  sortForImport(rows) {
    return [...rows].sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
  },
};
