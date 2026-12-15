import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@/generated/prisma/client";

// Adapter Neon memakai WebSocket (bukan HTTP) karena import data dan workflow butuh transaksi interaktif.
function createClient() {
  return new PrismaClient({
    adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL! }),
    // Bawaan Prisma 5 detik terlalu ketat untuk import data master atau generate puluhan lembar lewat jaringan.
    transactionOptions: { timeout: 30_000, maxWait: 10_000 },
  });
}

// Saat `next dev`, modul dimuat ulang tiap ada perubahan. Simpan satu client di globalThis
// agar tidak membuka koneksi baru setiap kali.
const globalForDb = globalThis as unknown as { db?: PrismaClient };

export const db = globalForDb.db ?? createClient();

if (process.env.NODE_ENV !== "production") globalForDb.db = db;
