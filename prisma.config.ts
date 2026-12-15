import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Sama seperti Next.js: .env.local lebih dulu, lalu .env sebagai cadangan.
config({ path: ".env.local" });
config();

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx scripts/seed.ts",
  },
  datasource: {
    // CLI (migrate) memakai koneksi langsung Neon bila ada, karena pooler tidak cocok untuk lock migrasi.
    // Fallback hanya agar `prisma generate` bisa jalan tanpa .env (misalnya di CI).
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "postgresql://localhost:5432/kpi_plus",
  },
});
