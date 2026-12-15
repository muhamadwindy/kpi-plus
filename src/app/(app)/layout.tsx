import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { requireSession } from "@/lib/session";
import { logoutAction } from "../(auth)/actions";

// Layout sementara; sidebar dan lonceng notifikasi menyusul di tahap 3.
// Bagian yang membaca session ada di balik <Suspense> karena Cache Components aktif.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="flex items-center justify-between gap-4 border-b px-6 py-3">
        <Link href="/dashboard" className="font-semibold text-primary">
          KPI Plus
        </Link>
        <Suspense fallback={<div className="h-8 w-48 animate-pulse rounded-md bg-muted" />}>
          <UserMenu />
        </Suspense>
      </header>
      <main className="flex-1 p-6">
        <Suspense fallback={<div className="h-32 max-w-md animate-pulse rounded-xl bg-muted" />}>
          <SessionGate>{children}</SessionGate>
        </Suspense>
      </main>
    </div>
  );
}

async function SessionGate({ children }: { children: React.ReactNode }) {
  await requireSession();
  return children;
}

async function UserMenu() {
  const { user } = await requireSession();
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="hidden text-muted-foreground sm:inline">{user.email}</span>
      <Button asChild variant="ghost" size="sm">
        <Link href="/settings/password">Ganti password</Link>
      </Button>
      <form action={logoutAction}>
        <Button type="submit" variant="outline" size="sm">
          Keluar
        </Button>
      </form>
    </div>
  );
}
