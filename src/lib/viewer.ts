import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { findEmployeeByUserId, isApprover } from "@/lib/db/queries/viewer";
import type { Roles } from "@/lib/navigation";
import { requireSession } from "@/lib/session";

const todayJakarta = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

/** User yang sedang login beserta perannya. Di-cache per request. */
export const getViewer = cache(async () => {
  const { user } = await requireSession();
  const employee = await findEmployeeByUserId(user.id);
  const roles: Roles = {
    isAdmin: user.role === "admin",
    isEmployee: Boolean(employee?.positionId && employee.isActive),
    isApprover: employee ? await isApprover(employee.id, todayJakarta()) : false,
  };
  return { user, employee, roles };
});

type Role = "admin" | "approver" | "employee";
const ROLE_KEY = { admin: "isAdmin", approver: "isApprover", employee: "isEmployee" } as const;

/** Tolak akses (404, supaya tidak membocorkan keberadaan halaman) jika user tidak punya salah satu peran. */
export async function requireRole(...allowed: Role[]) {
  const viewer = await getViewer();
  if (!allowed.some((r) => viewer.roles[ROLE_KEY[r]])) notFound();
  return viewer;
}
