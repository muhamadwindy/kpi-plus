import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import { DEMO_LOCKED_MESSAGE, isDemoAccount } from "@/lib/demo";

// Endpoint yang mengubah kredensial akun yang sedang login.
const CREDENTIAL_PATHS = new Set(["/change-password", "/change-email", "/update-user", "/set-password"]);

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  database: prismaAdapter(db, { provider: "postgresql" }),
  user: {
    additionalFields: {
      role: { type: "string", required: false, defaultValue: "user", input: false },
    },
  },
  // Sesi habis setelah 15 menit tanpa aktivitas. Setiap request yang membaca
  // sesi memperpanjangnya, paling sering sekali per menit agar DB tidak ditulis terus.
  session: {
    expiresIn: 60 * 15,
    updateAge: 60,
  },
  emailAndPassword: {
    enabled: true,
    // Akun dibuat oleh admin / seed, bukan registrasi mandiri.
    disableSignUp: true,
    minPasswordLength: 8,
    revokeSessionsOnPasswordReset: true,
    // Belum ada layanan email: link reset dicatat di log server. Link memakai path, bukan query string.
    sendResetPassword: async ({ user, token }) => {
      console.info(`[reset-password] ${user.email}: ${process.env.BETTER_AUTH_URL ?? ""}/reset-password/${token}`);
    },
  },
  // Lapisan kedua untuk request langsung ke /api/auth. Server action punya rate limit sendiri (lib/rate-limit).
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 900, max: 5 },
      "/request-password-reset": { window: 3600, max: 3 },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/request-password-reset" && isDemoAccount(ctx.body?.email)) {
        throw new APIError("FORBIDDEN", { message: DEMO_LOCKED_MESSAGE });
      }
      if (CREDENTIAL_PATHS.has(ctx.path)) {
        const session = await getSessionFromCtx(ctx);
        if (isDemoAccount(session?.user.email)) throw new APIError("FORBIDDEN", { message: DEMO_LOCKED_MESSAGE });
      }
    }),
  },
  advanced: {
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" },
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
