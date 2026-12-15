export type DateRange = { startDate: string; endDate: string };

/** Dua rentang tanggal (inklusif, format YYYY-MM-DD) saling beririsan. */
export function rangesOverlap(a: DateRange, b: DateRange) {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}

export function isActiveOn(range: DateRange, day: string) {
  return range.startDate <= day && day <= range.endDate;
}

/** Hari ini menurut zona waktu Jakarta, format YYYY-MM-DD. */
export function todayJakarta(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(now);
}
