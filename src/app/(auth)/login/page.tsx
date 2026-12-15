import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { DemoPicker } from "@/components/demo-picker";
import { MethodPanel } from "@/components/method-panel";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk · KPI Plus" };

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link href="/" className="w-fit rounded-lg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <BrandMark />
        </Link>

        <div className="mx-auto grid w-full max-w-md flex-1 content-center gap-8 py-10">
          <div className="grid gap-2">
            <h1 className="text-3xl font-semibold tracking-tight">Masuk</h1>
            <p className="text-muted-foreground">Pilih akun demo untuk langsung mencoba, atau masuk dengan email.</p>
          </div>

          <section aria-labelledby="demo-title" className="grid gap-3">
            <h2 id="demo-title" className="text-sm font-medium">
              Coba sebagai
            </h2>
            <DemoPicker />
          </section>

          <div className="flex items-center gap-3 text-xs text-muted-foreground" role="separator">
            <span className="h-px flex-1 bg-border" />
            atau dengan email
            <span className="h-px flex-1 bg-border" />
          </div>

          <LoginForm />
        </div>

        <p className="text-xs text-muted-foreground">
          Data demo kembali ke kondisi awal setiap hari.{" "}
          <Link href="/about" className="underline underline-offset-2 hover:text-foreground">
            Tentang proyek ini
          </Link>
        </p>
      </div>

      <MethodPanel />
    </main>
  );
}
