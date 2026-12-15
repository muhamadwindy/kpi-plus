import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk · KPI Plus" };

// Panel BSC/SMART dan tombol akun demo menyusul di tahap 11.
export default function LoginPage() {
  return (
    <main className="flex min-h-full flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold">Masuk ke KPI Plus</h1>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">Bank Sulistiyo</p>
        <LoginForm />
      </div>
    </main>
  );
}
