"use client";

import {
  Building2,
  CalendarRange,
  ClipboardCheck,
  Database,
  FileText,
  GitBranch,
  Handshake,
  LayoutDashboard,
  ListChecks,
  Loader2,
  type LucideIcon,
  ScrollText,
  Send,
} from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { isActivePath, type NavGroup, type NavIcon } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  sheet: FileText,
  approval: ClipboardCheck,
  delegation: Handshake,
  master: Database,
  period: CalendarRange,
  route: GitBranch,
  generate: Send,
  monitor: ListChecks,
  audit: ScrollText,
  company: Building2,
};

/** Ikon menu berubah jadi spinner, plus garis progres di atas layar, selama halaman tujuan dimuat. */
function LinkIcon({ icon: Icon }: { icon: LucideIcon }) {
  const { pending } = useLinkStatus();
  if (!pending) return <Icon className="size-4 shrink-0" aria-hidden />;
  return (
    <>
      <Loader2 className="size-4 shrink-0 animate-spin" aria-label="Memuat" />
      <span aria-hidden className="fixed inset-x-0 top-0 z-[70] h-0.5 overflow-hidden bg-primary/20">
        <span className="block h-full w-1/3 animate-[nav-progress_1s_ease-in-out_infinite] bg-primary" />
      </span>
    </>
  );
}

type Props = { groups: NavGroup[]; collapsed?: boolean; onNavigate?: () => void };

export function NavLinks({ groups, collapsed = false, onNavigate }: Props) {
  const pathname = usePathname();
  return (
    <nav aria-label="Navigasi utama" className="flex flex-col gap-5 px-3">
      {groups.map((group) => (
        <div key={group.label} className="flex flex-col gap-1">
          <p
            className={cn(
              "px-2 pb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground",
              collapsed && "sr-only",
            )}
          >
            {group.label}
          </p>
          {group.items.map((item) => {
            const Icon = ICONS[item.icon];
            const active = isActivePath(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex h-9 items-center gap-3 rounded-md px-2 text-sm font-medium transition-colors outline-none",
                  "focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  collapsed && "justify-center px-0",
                )}
              >
                <LinkIcon icon={Icon} />
                <span className={cn("truncate", collapsed && "sr-only")}>{item.label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
