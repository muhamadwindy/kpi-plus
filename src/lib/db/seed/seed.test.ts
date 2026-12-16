// Menjalankan migrasi asli + seed di PGlite (Postgres in-process), tanpa butuh Neon.
import { verifyPassword } from "better-auth/crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { num } from "@/lib/db/convert";
import { createTestDb, SEED_DIR } from "@/test/db";
import { demoPassword, runSeed } from ".";

let db: Awaited<ReturnType<typeof createTestDb>>;

async function snapshot() {
  const rows = await db.kpiSheet.findMany({
    select: { status: true, score: true, employee: { select: { nip: true } } },
    orderBy: [{ periodId: "asc" }, { employee: { nip: "asc" } }],
  });
  return rows.map((r) => ({ emp: r.employee.nip, status: r.status, score: num(r.score) }));
}

beforeAll(async () => {
  db = await createTestDb();
});

describe("seed", () => {
  it("memuat data master dari CSV", async () => {
    expect(await db.orgUnit.count()).toBe(13);
    expect(await db.position.count()).toBe(20);
    expect(await db.employee.count()).toBe(29);
    expect(await db.kpiMaster.count()).toBe(19);
    expect(await db.user.count()).toBe(29);
  });

  it("bobot setiap posisi berjumlah 100", async () => {
    const rows = await db.positionKpi.groupBy({ by: ["positionId"], _sum: { weight: true } });
    for (const r of rows) expect(num(r._sum.weight)).toBe(100);
  });

  it("akun demo bisa login dengan password demo, admin ber-role admin", async () => {
    const acc = await db.account.findFirstOrThrow({
      select: { password: true, user: { select: { role: true } } },
      where: { user: { email: "admin@banksulistiyo.id" } },
    });
    expect(acc.user.role).toBe("admin");
    expect(await verifyPassword({ hash: acc.password!, password: demoPassword() })).toBe(true);
  });

  it("2025 semua DONE dengan skor; 2026 status campuran", async () => {
    const rows = await db.kpiSheet.findMany({ select: { status: true, score: true, period: { select: { year: true } } } });
    const y2025 = rows.filter((r) => r.period.year === 2025);
    expect(y2025.length).toBe(26);
    expect(y2025.every((r) => r.status === "DONE" && r.score !== null)).toBe(true);

    const statuses = new Set(rows.filter((r) => r.period.year === 2026).map((r) => r.status));
    for (const s of ["SELF_ASSESSMENT", "APPROVAL_1", "APPROVAL_2", "REJECTED", "DONE"] as const) {
      expect(statuses).toContain(s);
    }
  });

  it("lembar Dewi 2026 SELF_ASSESSMENT dan realisasi masih kosong", async () => {
    const sheet = await db.kpiSheet.findFirstOrThrow({
      select: { status: true, items: true },
      where: { employee: { nip: "BS0008" }, period: { year: 2026 } },
    });
    expect(sheet.status).toBe("SELF_ASSESSMENT");
    expect(sheet.items.length).toBeGreaterThan(0);
    expect(sheet.items.every((i) => i.actual === null)).toBe(true);
  });

  it("riwayat terakhir setiap lembar sesuai statusnya, reject punya alasan", async () => {
    const sheets = await db.kpiSheet.findMany({
      select: { status: true, history: { orderBy: { id: "desc" }, take: 1 } },
    });
    for (const s of sheets) {
      const [last] = s.history;
      expect(last.toStatus).toBe(s.status);
      if (s.status === "REJECTED") expect(last.note).toBeTruthy();
    }
  });

  it("deterministik: seed ulang menghasilkan data yang sama", async () => {
    const before = await snapshot();
    await runSeed(db, SEED_DIR);
    expect(await snapshot()).toEqual(before);
  });
});
