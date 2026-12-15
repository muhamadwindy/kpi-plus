import { Prisma } from "@/generated/prisma/client";
import type { Db } from "@/lib/db/types";

function toJson(value: unknown) {
  return value === null || value === undefined ? Prisma.DbNull : (value as Prisma.InputJsonValue);
}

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
