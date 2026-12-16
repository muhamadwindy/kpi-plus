"use client";

import { useSyncExternalStore } from "react";

const TZ = "Asia/Jakarta";
const dateFmt = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ });
const timeFmt = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: TZ });
const hourFmt = new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: TZ });

function greeting(hour: number) {
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 18) return "Selamat sore";
  return "Selamat malam";
}

// Satu timer per detik untuk semua pemakai; di server belum ada jam (null) supaya tidak hydration mismatch.
let now = Date.now();
function subscribe(cb: () => void) {
  const id = setInterval(() => {
    now = Date.now();
    cb();
  }, 1000);
  return () => clearInterval(id);
}

/** Sapaan sesuai waktu WIB, tanggal, dan jam berdetik di kanan header. */
export function HeaderGreeting({ name }: { name: string }) {
  const time = useSyncExternalStore(subscribe, () => now, () => null);
  if (time === null) return <div className="h-10 w-40" />;
  const d = new Date(time);
  return (
    <div className="flex items-center gap-3">
      <div className="hidden text-right leading-tight sm:grid">
        <p className="text-sm font-medium">
          {greeting(Number(hourFmt.format(d)))}, {name.split(" ")[0]}
        </p>
        <p className="text-xs text-muted-foreground">{dateFmt.format(d)}</p>
      </div>
      <time
        dateTime={d.toISOString()}
        className="rounded-lg border bg-muted/40 px-2.5 py-1 font-mono text-sm tabular-nums"
        aria-label={`Pukul ${timeFmt.format(d)} WIB`}
      >
        {timeFmt.format(d).replaceAll(".", ":")}
        <span className="ml-1 text-[10px] font-sans text-muted-foreground">WIB</span>
      </time>
    </div>
  );
}
