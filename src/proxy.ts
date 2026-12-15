import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { limitMessage, rateLimit } from "@/lib/rate-limit";

const PUBLIC_AUTH = ["/login", "/forgot-password", "/reset-password"];
const isPublicAuth = (path: string) => PUBLIC_AUTH.some((p) => path === p || path.startsWith(`${p}/`));

// Cek cepat keberadaan cookie saja; validasi session sebenarnya tetap di server (requireSession).
export async function proxy(request: NextRequest) {
  const session = getSessionCookie(request);
  const { pathname } = request.nextUrl;

  if (!session && !isPublicAuth(pathname)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (session && pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // Server action yang mengubah data: 60 per menit per sesi login.
  if (session && request.method === "POST" && request.headers.has("next-action")) {
    const limit = await rateLimit("mutation", session);
    if (!limit.ok) {
      return new NextResponse(limitMessage(limit.retryAfter), {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfter), "Content-Type": "text/plain; charset=utf-8" },
      });
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/login",
    "/forgot-password",
    "/reset-password/:path*",
    "/dashboard/:path*",
    "/settings/:path*",
    "/sheets/:path*",
    "/approvals/:path*",
    "/delegations/:path*",
    "/admin/:path*",
    "/notifications/:path*",
  ],
};
