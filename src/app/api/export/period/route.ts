import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPeriod } from "@/lib/db/queries/periods";
import { periodWorkbook } from "@/lib/dashboard/export";

const bodySchema = z.object({ periodId: z.number().int().positive() });

/** Rekap Excel satu periode. POST supaya parameter tidak tampil di URL. */
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Periode tidak valid" }, { status: 400 });
  const period = await getPeriod(db, parsed.data.periodId);
  if (!period) return NextResponse.json({ error: "Periode tidak ditemukan" }, { status: 404 });

  const { buffer } = await periodWorkbook(db, period.id);
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="rekap-kpi-${period.year}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
