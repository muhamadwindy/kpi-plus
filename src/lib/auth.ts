import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import * as schema from "@/lib/db/schema";

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  database: drizzleAdapter(db, { provider: "pg", schema }),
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
  },
  advanced: {
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" },
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
