import "server-only";
import { fromDateString } from "@/lib/db/convert";
import type { Db } from "@/lib/db/types";
import { todayJakarta } from "@/lib/domain/delegation";

export type SheetAccess = "owner" | "approver" | "admin";

/**
 * Hak lihat satu lembar: pemilik, atasan 1/2 (atau penggantinya yang sedang aktif), atau admin.
 * Null berarti tidak boleh melihat sama sekali.
 */
export async function sheetAccess(
  db: Db,
  sheet: { employeeId: number; approver1Id: number | null; approver2Id: number | null },
  viewer: { employeeId: number | null; isAdmin: boolean },
): Promise<SheetAccess | null> {
  const me = viewer.employeeId;
  if (me !== null && sheet.employeeId === me) return "owner";

  const approvers = [sheet.approver1Id, sheet.approver2Id].filter((id): id is number => id !== null);
  if (me !== null && approvers.includes(me)) return "approver";
  if (me !== null && approvers.length) {
    const today = fromDateString(todayJakarta());
    const delegation = await db.delegation.findFirst({
      select: { id: true },
      where: { delegateId: me, approverId: { in: approvers }, startDate: { lte: today }, endDate: { gte: today } },
    });
    if (delegation) return "approver";
  }
  return viewer.isAdmin ? "admin" : null;
}
