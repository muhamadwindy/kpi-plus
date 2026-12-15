// Menjalankan migrasi asli + seed di PGlite (Postgres in-process), tanpa butuh Neon.
import { PGlite } from "@electric-sql/pglite";
import { verifyPassword } from "better-auth/crypto";
import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";
import { DEMO_PASSWORD, runSeed } from ".";

const root = process.cwd();
const client = new PGlite();
const db = drizzle(client, { schema });

async function snapshot() {
  return db
    .select({ emp: schema.employees.nip, status: schema.kpiSheets.status, score: schema.kpiSheets.score })
    .from(schema.kpiSheets)
    .innerJoin(schema.employees, eq(schema.employees.id, schema.kpiSheets.employeeId))
    .orderBy(schema.kpiSheets.periodId, schema.employees.nip);
}

beforeAll(async () => {
  await migrate(db, { migrationsFolder: path.join(root, "drizzle") });
  await runSeed(db, path.join(root, "seed"));
});

describe("seed", () => {
  it("memuat data master dari CSV", async () => {
    const count = async (t: Parameters<typeof db.$count>[0]) => db.$count(t);
    expect(await count(schema.orgUnits)).toBe(13);
    expect(await count(schema.positions)).toBe(20);
    expect(await count(schema.employees)).toBe(29);
    expect(await count(schema.kpiMaster)).toBe(19);
    expect(await count(schema.user)).toBe(29);
  });

  it("bobot setiap posisi berjumlah 100", async () => {
    const rows = await db
      .select({ total: sql<string>`sum(${schema.positionKpi.weight})` })
      .from(schema.positionKpi)
      .groupBy(schema.positionKpi.positionId);
    for (const r of rows) expect(Number(r.total)).toBe(100);
  });

  it("akun demo bisa login dengan password demo, admin ber-role admin", async () => {
    const [acc] = await db
      .select({ hash: schema.account.password, role: schema.user.role })
      .from(schema.account)
      .innerJoin(schema.user, eq(schema.user.id, schema.account.userId))
      .where(eq(schema.user.email, "admin@banksulistiyo.id"));
    expect(acc.role).toBe("admin");
    expect(await verifyPassword({ hash: acc.hash!, password: DEMO_PASSWORD })).toBe(true);
  });

  it("2025 semua DONE dengan skor; 2026 status campuran", async () => {
    const rows = await db
      .select({ year: schema.periods.year, status: schema.kpiSheets.status, score: schema.kpiSheets.score })
      .from(schema.kpiSheets)
      .innerJoin(schema.periods, eq(schema.periods.id, schema.kpiSheets.periodId));
    const y2025 = rows.filter((r) => r.year === 2025);
    expect(y2025.length).toBe(26);
    expect(y2025.every((r) => r.status === "DONE" && r.score !== null)).toBe(true);

    const statuses = new Set(rows.filter((r) => r.year === 2026).map((r) => r.status));
    for (const s of ["SELF_ASSESSMENT", "APPROVAL_1", "APPROVAL_2", "REJECTED", "DONE"] as const) {
      expect(statuses).toContain(s);
    }
  });

  it("lembar Dewi 2026 SELF_ASSESSMENT dan realisasi masih kosong", async () => {
    const [sheet] = await db
      .select({ id: schema.kpiSheets.id, status: schema.kpiSheets.status })
      .from(schema.kpiSheets)
      .innerJoin(schema.employees, eq(schema.employees.id, schema.kpiSheets.employeeId))
      .innerJoin(schema.periods, eq(schema.periods.id, schema.kpiSheets.periodId))
      .where(and(eq(schema.employees.nip, "BS0008"), eq(schema.periods.year, 2026)));
    expect(sheet.status).toBe("SELF_ASSESSMENT");
    const items = await db.select().from(schema.kpiSheetItems).where(eq(schema.kpiSheetItems.sheetId, sheet.id));
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((i) => i.actual === null)).toBe(true);
  });

  it("riwayat terakhir setiap lembar sesuai statusnya, reject punya alasan", async () => {
    const sheets = await db.select({ id: schema.kpiSheets.id, status: schema.kpiSheets.status }).from(schema.kpiSheets);
    const history = await db.select().from(schema.approvalHistory).orderBy(schema.approvalHistory.id);
    for (const s of sheets) {
      const last = history.filter((h) => h.sheetId === s.id).at(-1)!;
      expect(last.toStatus).toBe(s.status);
      if (s.status === "REJECTED") expect(last.note).toBeTruthy();
    }
  });

  it("deterministik: seed ulang menghasilkan data yang sama", async () => {
    const before = await snapshot();
    await runSeed(db, path.join(root, "seed"));
    expect(await snapshot()).toEqual(before);
  });
});
