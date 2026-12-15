import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { COMPANY_TAG } from "@/lib/company";
import { resetDemo } from "@/lib/demo-reset";

export const maxDuration = 300;

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization") ?? "";
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

// Dipanggil Vercel Cron setiap hari (lihat vercel.json) dengan header Authorization: Bearer CRON_SECRET.
export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { ms } = await resetDemo(null, "cron");
    revalidateTag(COMPANY_TAG, { expire: 0 });
    return NextResponse.json({ ok: true, ms });
  } catch (err) {
    console.error("cron reset-demo", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
