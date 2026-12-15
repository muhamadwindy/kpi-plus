import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { readFile } from "@/lib/storage";
import { IMAGE_TYPES } from "@/lib/validation/company";

const CONTENT_TYPE: Record<string, string> = Object.fromEntries(Object.entries(IMAGE_TYPES).map(([type, ext]) => [ext, type]));

// Logo dan foto pemilik bersifat publik (tampil di landing dan halaman Tentang).
export async function GET(_req: Request, ctx: RouteContext<"/api/company/[asset]">) {
  // Format: logo-<versi> atau owner-photo-<versi>; versi hanya pemecah cache.
  const asset = /^(logo|owner-photo)-\d+$/.exec((await ctx.params).asset)?.[1];
  const notFound = NextResponse.json({ error: "Tidak ditemukan" }, { status: 404 });
  if (!asset) return notFound;

  const row = await db.companyProfile.findFirst({ select: { logoUrl: true, ownerPhotoUrl: true }, orderBy: { id: "asc" } });
  const pathname = asset === "logo" ? row?.logoUrl : row?.ownerPhotoUrl;
  if (!pathname) return notFound;
  const file = await readFile(pathname);
  if (!file) return notFound;

  const ext = pathname.split(".").pop()?.toLowerCase() ?? "";
  const type = CONTENT_TYPE[ext];
  if (!type) return notFound;
  return new Response(file.body, {
    headers: {
      "Content-Type": type,
      "Content-Length": String(file.size),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
