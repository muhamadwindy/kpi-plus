const relative = new Intl.RelativeTimeFormat("id", { numeric: "auto" });
const absolute = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["second", 60],
  ["minute", 60],
  ["hour", 24],
  ["day", 7],
];

/** "5 menit yang lalu", "kemarin"; lebih dari seminggu ditampilkan sebagai tanggal. */
export function formatRelative(value: Date | string, now = new Date()) {
  const date = typeof value === "string" ? new Date(value) : value;
  let diff = (date.getTime() - now.getTime()) / 1000;
  for (const [unit, size] of STEPS) {
    if (Math.abs(diff) < size) return relative.format(Math.round(diff), unit);
    diff /= size;
  }
  return absolute.format(date);
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
