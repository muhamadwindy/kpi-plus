"use client";

import { Bell, CheckCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { markAllNotificationsReadAction, markNotificationReadAction } from "@/app/(app)/notifications/actions";
import { NavProgress } from "@/components/page-skeleton";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

const POLL_MS = 30_000;

type Item = { id: number; title: string; body: string | null; link: string | null; readAt: string | null; createdAt: string };
export type BellData = { items: Item[]; unread: number };

export function NotificationBell({ initial }: { initial: BellData }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [pending, startTransition] = useTransition();

  const refresh = useCallback(async () => {
    const res = await fetch("/api/notifications", { cache: "no-store" }).catch(() => null);
    if (res?.ok) setData(await res.json());
  }, []);

  // Polling ringan tanpa websocket; berhenti saat tab tidak terlihat.
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, POLL_MS);
    const onVisible = () => !document.hidden && void refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  function open(item: Item) {
    if (!item.readAt) {
      setData((d) => ({
        unread: Math.max(0, d.unread - 1),
        items: d.items.map((i) => (i.id === item.id ? { ...i, readAt: new Date().toISOString() } : i)),
      }));
    }
    startTransition(async () => {
      if (!item.readAt) await markNotificationReadAction(item.id);
      if (item.link) router.push(item.link);
    });
  }

  async function readAll() {
    const now = new Date().toISOString();
    setData((d) => ({ unread: 0, items: d.items.map((i) => ({ ...i, readAt: i.readAt ?? now })) }));
    await markAllNotificationsReadAction();
  }

  const label = data.unread ? `Notifikasi, ${data.unread} belum dibaca` : "Notifikasi";

  return (
    <DropdownMenu onOpenChange={(isOpen) => isOpen && void refresh()}>
      {pending && <NavProgress />}
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="relative size-9 px-0" aria-label={label}>
          <Bell className="size-5" aria-hidden />
          {data.unread > 0 && (
            <span className="absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full bg-highlight px-1 text-[10px] font-semibold leading-4 text-black">
              {data.unread > 99 ? "99+" : data.unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-1rem))] p-0">
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <DropdownMenuLabel className="p-0 font-semibold">Notifikasi</DropdownMenuLabel>
          {data.unread > 0 && (
            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={readAll}>
              <CheckCheck aria-hidden /> Tandai semua dibaca
            </Button>
          )}
        </div>
        <DropdownMenuSeparator className="m-0" />
        {data.items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
            <Bell className="size-6 text-muted-foreground" aria-hidden />
            <p className="text-sm text-muted-foreground">Belum ada notifikasi.</p>
          </div>
        ) : (
          <div className="max-h-96 overflow-y-auto p-1">
            {data.items.map((item) => (
              <DropdownMenuItem key={item.id} onSelect={() => open(item)} className="items-start gap-3 py-2">
                <span
                  aria-hidden
                  className={cn("mt-1.5 size-2 shrink-0 rounded-full", item.readAt ? "bg-transparent" : "bg-primary")}
                />
                <span className="grid min-w-0 gap-0.5">
                  <span className={cn("text-sm", !item.readAt && "font-medium")}>
                    {item.title}
                    {!item.readAt && <span className="sr-only"> (belum dibaca)</span>}
                  </span>
                  {item.body && <span className="line-clamp-2 text-xs text-muted-foreground">{item.body}</span>}
                  <span className="text-xs text-muted-foreground">{formatRelative(item.createdAt)}</span>
                </span>
              </DropdownMenuItem>
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
