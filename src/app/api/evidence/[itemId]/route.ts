import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { findEmployeeByUserId } from "@/lib/db/queries/viewer";
import { sheetAccess } from "@/lib/sheets/access";
import { readFile } from "@/lib/storage";
import { EVIDENCE_TYPES } from "@/lib/validation/sheet";

const CONTENT_TYPE: Record<string, string> = Object.fromEntries(
  Object.entries(EVIDENCE_TYPES).map(([type, ext]) => [ext, type]),
);

// Bukti dukung disimpan private; file hanya dikirim ke pemilik lembar, atasannya, atau admin.
export async function GET(_req: Request, ctx: RouteContext<"/api/evidence/[itemId]">) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const itemId = Number((await ctx.params).itemId);
  const notFound = NextResponse.json({ error: "Tidak ditemukan" }, { status: 404 });
  if (!Number.isInteger(itemId) || itemId <= 0) return notFound;

  const item = await db.kpiSheetItem.findUnique({
    where: { id: itemId },
    select: { evidenceUrl: true, sheet: { select: { employeeId: true, approver1Id: true, approver2Id: true } } },
  });
  if (!item?.evidenceUrl) return notFound;

  const employee = await findEmployeeByUserId(session.user.id);
  const access = await sheetAccess(db, item.sheet, {
    employeeId: employee?.id ?? null,
    isAdmin: session.user.role === "admin",
  });
  if (!access) return notFound;

  const file = await readFile(item.evidenceUrl);
  if (!file) return notFound;

  const ext = item.evidenceUrl.split(".").pop()?.toLowerCase() ?? "";
  const filename = item.evidenceUrl.split("/").pop() ?? "bukti";
  return new Response(file.body, {
    headers: {
      "Content-Type": CONTENT_TYPE[ext] ?? "application/octet-stream",
      "Content-Length": String(file.size),
      "Content-Disposition": `inline; filename="${filename.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
