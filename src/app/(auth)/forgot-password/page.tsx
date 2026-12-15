import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = { title: "Lupa Password · KPI Plus" };

export default function ForgotPasswordPage() {
  return (
    <main className="flex min-h-full flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold">Lupa password</h1>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">Masukkan email akun Anda. Kami kirim link untuk membuat password baru.</p>
        <ForgotPasswordForm />
        <Link href="/login" className="mt-6 inline-block text-sm text-primary underline-offset-2 hover:underline">
          Kembali ke halaman masuk
        </Link>
      </div>
    </main>
  );
}
