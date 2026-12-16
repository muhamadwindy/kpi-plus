"use client";

import { useSyncExternalStore } from "react";

const TZ = "Asia/Jakarta";
const dateFmt = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ });
const timeFmt = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const hourFmt = new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: TZ });

function greeting(hour: number) {
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 18) return "Selamat sore";
  return "Selamat malam";
}

// Jam diperbarui tiap 15 detik; di server belum ada jam (null) supaya tidak terjadi hydration mismatch.
let now = Date.now();
function subscribe(cb: () => void) {
  const id = setInterval(() => {
    now = Date.now();
    cb();
  }, 15_000);
  return () => clearInterval(id);
}

/** Sapaan sesuai waktu WIB, tanggal, dan jam di header aplikasi. */
export function HeaderGreeting({ name }: { name: string }) {
  const time = useSyncExternalStore(subscribe, () => now, () => null);
  const first = name.split(" ")[0];
  if (time === null) return <div className="h-9 min-w-0 flex-1" />;
  const d = new Date(time);
  return (
    <div className="grid min-w-0 flex-1 leading-tight">
      <p className="truncate text-sm font-medium">
        {greeting(Number(hourFmt.format(d)))}, {first}
      </p>
      <p className="truncate text-xs text-muted-foreground">
        <span className="hidden sm:inline">{dateFmt.format(d)} · </span>
        <time dateTime={d.toISOString()}>{timeFmt.format(d)} WIB</time>
      </p>
    </div>
  );
}
