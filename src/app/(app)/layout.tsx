import { cookies } from "next/headers";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell/app-shell";
import { PageSkeleton } from "@/components/page-skeleton";
import { getCompany } from "@/lib/company";
import { db } from "@/lib/db";
import { listNotifications } from "@/lib/db/queries/notifications";
import { tourSteps } from "@/lib/tour";
import { buildNav, roleLabel, SIDEBAR_COOKIE } from "@/lib/navigation";
import { getViewer } from "@/lib/viewer";

// Shell membaca session, jadi dirender di balik <Suspense> (Cache Components aktif).
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const [{ user, roles }, cookieStore, company] = await Promise.all([getViewer(), cookies(), getCompany()]);
  const [notifications, prefs] = await Promise.all([
    listNotifications(user.id),
    db.userPrefs.findUnique({ where: { userId: user.id }, select: { tourCompleted: true } }),
  ]);

  return (
    <AppShell
      companyName={company.name}
      credit={company.ownerName ? { name: company.ownerName, url: company.githubUrl ?? company.portfolioUrl } : null}
      tour={prefs?.tourCompleted ? null : tourSteps(roles)}
      nav={buildNav(roles)}
      user={{ name: user.name, email: user.email, roleLabel: roleLabel(roles) }}
      notifications={{
        unread: notifications.unread,
        items: notifications.items.map((n) => ({
          ...n,
          readAt: n.readAt?.toISOString() ?? null,
          createdAt: n.createdAt.toISOString(),
        })),
      }}
      initialCollapsed={cookieStore.get(SIDEBAR_COOKIE)?.value === "1"}
    >
      <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
    </AppShell>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh flex-1">
      <div className="hidden w-64 shrink-0 border-r bg-card md:block" />
      <div className="flex flex-1 flex-col">
        <div className="h-14 border-b" />
        <div className="p-4 md:p-6">
          <PageSkeleton />
        </div>
      </div>
    </div>
  );
}
