import type { Prisma } from "@/generated/prisma/client";

// Kolom `date` di Prisma dibaca sebagai Date pada tengah malam UTC. Aplikasi memakai
// string "YYYY-MM-DD" (tanggal kalender tanpa zona waktu), jadi konversi di sini.

export function toDateString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function fromDateString(s: string): Date {
  return new Date(`${s}T00:00:00.000Z`);
}

// Kolom `numeric` dibaca sebagai Decimal. Nilai KPI kecil (bobot, target, skor) sehingga
// aman diubah ke number untuk dihitung di lib/domain.

export function num(d: Prisma.Decimal): number;
export function num(d: Prisma.Decimal | null): number | null;
export function num(d: Prisma.Decimal | null): number | null {
  return d === null ? null : d.toNumber();
}
