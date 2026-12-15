import { db } from "@/lib/db";
import { fromDateString } from "@/lib/db/convert";

export async function findEmployeeByUserId(userId: string) {
  return db.employee.findUnique({
    select: { id: true, name: true, positionId: true, isActive: true },
    where: { userId },
  });
}

/** Atasan = tercantum sebagai atasan 1/2 di periode yang belum ditutup, atau sedang menerima delegasi. */
export async function isApprover(employeeId: number, today: string) {
  if (await isRouteApprover(employeeId)) return true;

  const day = fromDateString(today);
  const delegation = await db.delegation.findFirst({
    select: { id: true },
    where: { delegateId: employeeId, startDate: { lte: day }, endDate: { gte: day } },
  });
  return Boolean(delegation);
}

/** Atasan menurut rute approval (bukan karena delegasi). Hanya mereka yang boleh mendelegasikan. */
export async function isRouteApprover(employeeId: number) {
  const route = await db.approvalRoute.findFirst({
    select: { id: true },
    where: {
      period: { status: { not: "CLOSED" } },
      OR: [{ approver1Id: employeeId }, { approver2Id: employeeId }],
    },
  });
  return Boolean(route);
}
