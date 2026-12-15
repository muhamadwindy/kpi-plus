import { Prisma } from "@/generated/prisma/client";
import type { Db } from "@/lib/db/types";

function toJson(value: unknown) {
  return value === null || value === undefined ? Prisma.DbNull : (value as Prisma.InputJsonValue);
}

/** Entri audit terbaru beserta nama pelakunya. Filter dan pencarian dilakukan di browser. */
export async function listAudit(db: Db, take = 500) {
  const rows = await db.auditLog.findMany({
    orderBy: { id: "desc" },
    take,
    include: { actor: { select: { name: true, email: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    entity: r.entity,
    entityId: r.entityId,
    before: r.before,
    after: r.after,
    createdAt: r.createdAt,
    actor: r.actor?.name ?? "Sistem",
  }));
}
export type AuditRow = Awaited<ReturnType<typeof listAudit>>[number];

export async function writeAudit(
  db: Db,
  entry: { actorId: string | null; entity: string; entityId: string | number; before: unknown; after: unknown },
) {
  await db.auditLog.create({
    data: {
      actorId: entry.actorId,
      entity: entry.entity,
      entityId: String(entry.entityId),
      before: toJson(entry.before),
      after: toJson(entry.after),
    },
  });
}
