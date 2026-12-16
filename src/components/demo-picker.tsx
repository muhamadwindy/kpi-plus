"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { DEMO_ACCOUNTS } from "@/lib/demo";
import { cn } from "@/lib/utils";

/** Kunci sessionStorage untuk membawa email pilihan dari landing ke halaman masuk tanpa query string. */
export const DEMO_EMAIL_KEY = "kpi-demo-email";

/** Isi email di form login dan pindahkan fokus ke password. Kembalikan false bila form tidak ada di halaman ini. */
export function fillLoginEmail(email: string) {
  const input = document.querySelector<HTMLInputElement>("form input[name='email']");
  if (!input) return false;
  input.value = email;
  input.form?.querySelector<HTMLInputElement>("input[name='password']")?.focus();
  return true;
}

/** Pilihan akun demo per role. Hanya mengisi email; password tetap diketik sendiri. */
export function DemoPicker({ className, compact }: { className?: string; compact?: boolean }) {
  const router = useRouter();

  function pick(email: string) {
    if (fillLoginEmail(email)) return;
    sessionStorage.setItem(DEMO_EMAIL_KEY, email);
    router.push("/login");
  }

  return (
    <ul className={cn("grid gap-2", !compact && "sm:grid-cols-2", className)}>
      {DEMO_ACCOUNTS.map((a) => (
        <li key={a.key}>
          <button
            type="button"
            onClick={() => pick(a.email)}
            className="group flex h-full w-full items-start gap-3 rounded-xl border bg-card p-3 text-left transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="text-xs font-semibold tracking-wide text-primary uppercase">{a.role}</span>
              <span className="font-medium">{a.name}</span>
              {!compact && <span className="text-xs text-muted-foreground">{a.hint}</span>}
            </span>
            <ArrowRight
              className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
              aria-hidden
            />
          </button>
        </li>
      ))}
    </ul>
  );
}
