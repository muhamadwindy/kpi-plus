import { sql } from "drizzle-orm";
import { companyProfile } from "@/lib/db/schema";
import { seedMaster } from "./master";
import { seedTransactions } from "./transactions";
import type { Db } from "@/lib/db/types";

export { DEMO_PASSWORD } from "./master";

const ALL_TABLES = sql`
  "approval_history", "sheet_snapshots", "kpi_sheet_items", "kpi_sheets", "delegations",
  "approval_routes", "periods", "notifications", "audit_logs", "user_prefs", "company_profile",
  "position_kpi", "kpi_master", "employees", "positions", "org_units",
  "verification", "session", "account", "user"
`;

/** Kosongkan semua data lalu isi ulang dari CSV + data transaksi demo. Dipakai `npm run db:seed` dan Reset Demo. */
export async function runSeed(db: Db, csvDir: string) {
  await db.execute(sql`TRUNCATE TABLE ${ALL_TABLES} RESTART IDENTITY CASCADE`);

  const { employeeIds, adminUserId } = await seedMaster(db, csvDir);
  await seedTransactions(db, csvDir, employeeIds, adminUserId);

  await db.insert(companyProfile).values({
    name: "Bank Sulistiyo",
    tagline: "Kinerja terukur, tumbuh bersama",
    description: "Bank fiktif untuk studi kasus aplikasi manajemen KPI pegawai.",
    primaryColor: "#0f6e6e",
    accentColor: "#e0a526",
    address: "Jl. Contoh No. 1, Jakarta",
    email: "info@banksulistiyo.id",
    phone: "(021) 000-0000",
    ownerName: "Muhamad Windy Sulistiyo",
    githubUrl: "https://github.com/muhamadwindy",
  });
}
