import { auditLogs } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";

export async function writeAudit(
  db: Db,
  entry: { actorId: string | null; entity: string; entityId: string | number; before: unknown; after: unknown },
) {
  await db.insert(auditLogs).values({
    actorId: entry.actorId,
    entity: entry.entity,
    entityId: String(entry.entityId),
    before: entry.before ?? null,
    after: entry.after ?? null,
  });
}
