import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getEntity, isEntityKey } from "@/lib/master/entities";
import { getHandler } from "@/lib/master/server";
import { toCsv, toXlsx } from "@/lib/master/server/files";

export async function GET(request: Request, ctx: RouteContext<"/api/admin/master/[entity]/export">) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { entity } = await ctx.params;
  const def = getEntity(entity);
  if (!def || !isEntityKey(entity)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const rows = await getHandler(entity).list(db);
  const format = new URL(request.url).searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
  const stamp = new Date().toISOString().slice(0, 10);

  if (format === "xlsx") {
    return new NextResponse(new Uint8Array(await toXlsx(def, rows)), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${def.file}_${stamp}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  }
  return new NextResponse(toCsv(def, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${def.file}_${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
