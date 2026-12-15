import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { listNotifications } from "@/lib/db/queries/notifications";

// Dipanggil lonceng notifikasi setiap ±30 detik. Polling bukan aktivitas
// pengguna, jadi tidak boleh memperpanjang sesi: tab yang dibiarkan terbuka tetap logout.
export async function GET() {
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableRefresh: true },
  });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await listNotifications(session.user.id);
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
