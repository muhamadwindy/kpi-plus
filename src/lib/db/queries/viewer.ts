import { and, eq, gte, lte, ne, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { approvalRoutes, delegations, employees, periods } from "@/lib/db/schema";

export async function findEmployeeByUserId(userId: string) {
  const [row] = await db
    .select({ id: employees.id, name: employees.name, positionId: employees.positionId, isActive: employees.isActive })
    .from(employees)
    .where(eq(employees.userId, userId));
  return row ?? null;
}

/** Atasan = tercantum sebagai atasan 1/2 di periode yang belum ditutup, atau sedang menerima delegasi. */
export async function isApprover(employeeId: number, today: string) {
  if (await isRouteApprover(employeeId)) return true;

  const [delegation] = await db
    .select({ one: sql`1` })
    .from(delegations)
    .where(and(eq(delegations.delegateId, employeeId), lte(delegations.startDate, today), gte(delegations.endDate, today)))
    .limit(1);
  return Boolean(delegation);
}

/** Atasan menurut rute approval (bukan karena delegasi). Hanya mereka yang boleh mendelegasikan. */
export async function isRouteApprover(employeeId: number) {
  const [route] = await db
    .select({ one: sql`1` })
    .from(approvalRoutes)
    .innerJoin(periods, eq(periods.id, approvalRoutes.periodId))
    .where(
      and(
        ne(periods.status, "CLOSED"),
        or(eq(approvalRoutes.approver1Id, employeeId), eq(approvalRoutes.approver2Id, employeeId)),
      ),
    )
    .limit(1);
  return Boolean(route);
}
