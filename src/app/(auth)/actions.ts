"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { DEMO_PASSWORD } from "@/lib/db/seed/master";
import { DEMO_ACCOUNTS, DEMO_LOCKED_MESSAGE, type DemoKey, isDemoAccount } from "@/lib/demo";
import { limitMessage, rateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/lib/session";
import { changePasswordSchema, forgotPasswordSchema, loginSchema, resetPasswordSchema, type FormState } from "@/lib/validation/auth";

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const limit = await rateLimit("login", `${await clientIp()}|${parsed.data.email.toLowerCase()}`);
  if (!limit.ok) return { error: limitMessage(limit.retryAfter) };

  try {
    await auth.api.signInEmail({ body: parsed.data, headers: await headers() });
  } catch (err) {
    if (err instanceof APIError) return { error: "Email atau password salah." };
    console.error("loginAction", err);
    return { error: "Terjadi kesalahan. Coba lagi beberapa saat." };
  }
  redirect("/dashboard");
}

/** Masuk sekali klik ke akun demo. Password tidak pernah dikirim ke browser. */
export async function demoLoginAction(key: DemoKey): Promise<FormState> {
  const account = DEMO_ACCOUNTS.find((a) => a.key === key);
  if (!account) return { error: "Akun demo tidak dikenal." };
  const limit = await rateLimit("login", `${await clientIp()}|demo`);
  if (!limit.ok) return { error: limitMessage(limit.retryAfter) };

  try {
    await auth.api.signInEmail({ body: { email: account.email, password: DEMO_PASSWORD }, headers: await headers() });
  } catch (err) {
    console.error("demoLoginAction", err);
    return { error: "Akun demo sedang tidak bisa dipakai. Coba lagi beberapa saat." };
  }
  redirect("/dashboard");
}

export async function logoutAction() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
}

export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireSession();
  if (isDemoAccount(user.email)) return { error: DEMO_LOCKED_MESSAGE };
  const parsed = changePasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  try {
    await auth.api.changePassword({
      body: {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        revokeOtherSessions: true,
      },
      headers: await headers(),
    });
  } catch (err) {
    if (err instanceof APIError) return { error: "Password lama salah." };
    console.error("changePasswordAction", err);
    return { error: "Terjadi kesalahan. Coba lagi beberapa saat." };
  }
  return { success: "Password berhasil diganti. Sesi di perangkat lain sudah dikeluarkan." };
}

const RESET_SENT = "Jika email terdaftar, link untuk membuat password baru sudah dikirim.";

export async function forgotPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = forgotPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const email = parsed.data.email.toLowerCase();
  if (isDemoAccount(email)) return { error: DEMO_LOCKED_MESSAGE };

  const limit = await rateLimit("forgotPassword", email);
  if (!limit.ok) return { error: limitMessage(limit.retryAfter) };

  try {
    await auth.api.requestPasswordReset({ body: { email }, headers: await headers() });
  } catch (err) {
    // Jangan bocorkan apakah email terdaftar.
    if (!(err instanceof APIError)) console.error("forgotPasswordAction", err);
  }
  return { success: RESET_SENT };
}

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  try {
    await auth.api.resetPassword({ body: { token: parsed.data.token, newPassword: parsed.data.newPassword } });
  } catch (err) {
    if (err instanceof APIError) return { error: "Link sudah kedaluwarsa atau tidak valid. Minta link baru." };
    console.error("resetPasswordAction", err);
    return { error: "Terjadi kesalahan. Coba lagi beberapa saat." };
  }
  return { success: "Password baru tersimpan. Silakan masuk." };
}
