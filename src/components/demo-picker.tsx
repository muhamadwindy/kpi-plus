"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { demoLoginAction } from "@/app/(auth)/actions";
import { DEMO_ACCOUNTS, type DemoKey } from "@/lib/demo";
import { cn } from "@/lib/utils";

/** Tombol masuk sekali klik ke akun demo per role. */
export function DemoPicker({ className, compact }: { className?: string; compact?: boolean }) {
  const [pending, startTransition] = useTransition();
  const [active, setActive] = useState<DemoKey | null>(null);
  const [error, setError] = useState<string | null>(null);

  function login(key: DemoKey) {
    setActive(key);
    setError(null);
    startTransition(async () => {
      const result = await demoLoginAction(key).catch(() => ({ error: "Tidak bisa terhubung. Coba lagi." }));
      if (result?.error) {
        setError(result.error);
        setActive(null);
      }
    });
  }

  return (
    <div className={cn("grid gap-2", className)}>
      <ul className={cn("grid gap-2", !compact && "sm:grid-cols-2")}>
        {DEMO_ACCOUNTS.map((a) => {
          const loading = pending && active === a.key;
          return (
            <li key={a.key}>
              <button
                type="button"
                onClick={() => login(a.key)}
                disabled={pending}
                className="group flex h-full w-full items-start gap-3 rounded-xl border bg-card p-3 text-left transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-wait disabled:opacity-70"
              >
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="text-xs font-semibold tracking-wide text-primary uppercase">{a.role}</span>
                  <span className="font-medium">{a.name}</span>
                  {!compact && <span className="text-xs text-muted-foreground">{a.hint}</span>}
                </span>
                {loading ? (
                  <Loader2 className="mt-1 size-4 shrink-0 animate-spin text-primary" aria-label="Memproses" />
                ) : (
                  <ArrowRight
                    className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                    aria-hidden
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
