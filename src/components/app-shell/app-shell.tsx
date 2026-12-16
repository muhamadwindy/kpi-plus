"use client";

import { Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { type NavGroup, SIDEBAR_COOKIE } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { NavLinks } from "./nav-links";
import { type BellData, NotificationBell } from "./notification-bell";
import { HeaderGreeting } from "./header-greeting";
import { UserMenu } from "./user-menu";
import { Tour } from "@/components/tour";
import type { TourStep } from "@/lib/tour";

type Props = {
  companyName: string;
  credit: { name: string; url: string | null } | null;
  tour: TourStep[] | null;
  nav: NavGroup[];
  user: { name: string; email: string; roleLabel: string };
  notifications: BellData;
  initialCollapsed: boolean;
  children: React.ReactNode;
};

function Brand({ compact = false, name }: { compact?: boolean; name: string }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
        K+
      </span>
      <span className={cn("grid leading-tight", compact && "sr-only")}>
        <span className="font-semibold">KPI Plus</span>
        <span className="text-xs text-muted-foreground">{name}</span>
      </span>
    </Link>
  );
}

function Credit({ name, url }: { name: string; url: string | null }) {
  return (
    <p className="border-t px-4 py-3 text-xs text-muted-foreground">
      Dibuat oleh{" "}
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline-offset-2 hover:underline">
          {name}
        </a>
      ) : (
        <span className="font-medium text-foreground">{name}</span>
      )}
    </p>
  );
}

export function AppShell({ companyName, credit, tour, nav, user, notifications, initialCollapsed, children }: Props) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? 1 : 0}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <div className="flex min-h-dvh flex-1">
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r bg-card transition-[width] duration-200 md:flex",
          collapsed ? "w-16" : "w-64",
        )}
      >
        <div className={cn("flex h-14 items-center border-b", collapsed ? "justify-center" : "px-4")}>
          <Brand compact={collapsed} name={companyName} />
        </div>
        <div className="flex-1 overflow-y-auto py-4">
          <NavLinks groups={nav} collapsed={collapsed} />
        </div>
        {credit && !collapsed && <Credit {...credit} />}
        <div className={cn("border-t p-3", collapsed && "flex justify-center")}>
          <Button
            variant="ghost"
            size="sm"
            onClick={toggle}
            aria-label={collapsed ? "Lebarkan sidebar" : "Ciutkan sidebar"}
            aria-expanded={!collapsed}
            className={cn("text-muted-foreground", !collapsed && "w-full justify-start")}
          >
            {collapsed ? <PanelLeftOpen aria-hidden /> : <PanelLeftClose aria-hidden />}
            {!collapsed && "Ciutkan"}
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur md:px-6">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="sm" className="size-9 px-0 md:hidden" aria-label="Buka menu">
                <Menu className="size-5" aria-hidden />
              </Button>
            </SheetTrigger>
            <SheetContent>
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <div className="flex h-14 items-center border-b px-4">
                <Brand name={companyName} />
              </div>
              <div className="flex-1 overflow-y-auto py-4">
                <NavLinks groups={nav} onNavigate={() => setMobileOpen(false)} />
              </div>
              {credit && <Credit {...credit} />}
            </SheetContent>
          </Sheet>
          <div className="md:hidden">
            <Brand compact name={companyName} />
          </div>
          <HeaderGreeting name={user.name} />
          <div className="ml-auto flex items-center gap-1">
            <div data-tour="bell">
              <NotificationBell initial={notifications} />
            </div>
            <UserMenu {...user} />
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6">{children}</main>
        {tour && tour.length > 0 && <Tour steps={tour} />}
      </div>
    </div>
  );
}
