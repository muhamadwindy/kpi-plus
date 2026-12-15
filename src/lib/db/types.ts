import type { Prisma, PrismaClient } from "@/generated/prisma/client";

/**
 * Client Prisma untuk adapter apa pun (Neon di aplikasi, PGlite di test),
 * atau client di dalam transaksi yang sedang berjalan.
 */
export type Db = PrismaClient | Prisma.TransactionClient;

/**
 * Jalankan `fn` dalam transaksi. Kalau `db` sudah berada di dalam transaksi,
 * `fn` ikut transaksi itu, karena Prisma tidak mendukung transaksi bersarang.
 */
export function inTransaction<T>(db: Db, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return "$transaction" in db ? db.$transaction(fn) : fn(db);
}
