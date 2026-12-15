import { and, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";
import { readCsv } from "@/lib/db/seed/csv";
import { createDelegation, deleteDelegation } from "@/lib/delegations/server";
import { createTestDb, SEED_DIR } from "@/test/db";
import { autoFillRoutes, saveRoute } from "./server";

let db: Awaited<ReturnType<typeof createTestDb>>;
let periodId: number;
const ADMIN = "usr_bs9999";

async function nipToId() {
  const rows = await db.select({ id: schema.employees.id, nip: schema.employees.nip }).from(schema.employees);
  return new Map(rows.map((r) => [r.nip, r.id]));
}

beforeAll(async () => {
  db = await createTestDb();
  const [p] = await db
    .insert(schema.periods)
    .values({ year: 2027, name: "Penilaian KPI 2027", openDate: "2027-01-15", closeDate: "2027-12-31" })
    .returning();
  periodId = p.id;
});

describe("autoFillRoutes", () => {
  it("menghasilkan rute yang sama dengan approval_routes.csv dari struktur organisasi", async () => {
    const result = await autoFillRoutes(db, periodId, false, ADMIN);
    expect(result).toEqual({ filled: 26, kept: 0, noApprover: 2 });

    const ids = await nipToId();
    const expected = (await readCsv(SEED_DIR, "approval_routes.csv")).map((r) => ({
      employeeId: ids.get(r.employee_nip),
      approver1Id: r.approver1_nip ? ids.get(r.approver1_nip) : null,
      approver2Id: r.approver2_nip ? ids.get(r.approver2_nip) : null,
    }));
    const actual = await db
      .select({
        employeeId: schema.approvalRoutes.employeeId,
        approver1Id: schema.approvalRoutes.approver1Id,
        approver2Id: schema.approvalRoutes.approver2Id,
      })
      .from(schema.approvalRoutes)
      .where(eq(schema.approvalRoutes.periodId, periodId));

    const byEmployee = (a: { employeeId?: number }, b: { employeeId?: number }) => a.employeeId! - b.employeeId!;
    expect(actual.sort(byEmployee)).toEqual(expected.sort(byEmployee));
  });

  it("tanpa timpa, rute yang sudah diedit manual dipertahankan", async () => {
    const ids = await nipToId();
    const dewi = ids.get("BS0008")!;
    await saveRoute(db, { periodId, employeeId: dewi, approver1Id: ids.get("BS0003")!, approver2Id: null }, ADMIN);

    const result = await autoFillRoutes(db, periodId, false, ADMIN);
    expect(result.filled).toBe(0);
    const [route] = await db
      .select()
      .from(schema.approvalRoutes)
      .where(and(eq(schema.approvalRoutes.periodId, periodId), eq(schema.approvalRoutes.employeeId, dewi)));
    expect(route.approver1Id).toBe(ids.get("BS0003"));

    await autoFillRoutes(db, periodId, true, ADMIN);
    const [overwritten] = await db
      .select()
      .from(schema.approvalRoutes)
      .where(and(eq(schema.approvalRoutes.periodId, periodId), eq(schema.approvalRoutes.employeeId, dewi)));
    expect(overwritten.approver1Id).toBe(ids.get("BS0007"));
  });

  it("menolak pegawai menjadi atasan dirinya sendiri", async () => {
    const ids = await nipToId();
    const dewi = ids.get("BS0008")!;
    await expect(saveRoute(db, { periodId, employeeId: dewi, approver1Id: dewi, approver2Id: null }, ADMIN)).rejects.toThrow(
      /dirinya sendiri/,
    );
  });
});

describe("delegasi", () => {
  it("menolak rentang yang beririsan untuk atasan yang sama, dan hanya pemiliknya yang bisa membatalkan", async () => {
    const ids = await nipToId();
    const budi = ids.get("BS0007")!;
    const input = { approverId: budi, delegateId: ids.get("BS0021")!, startDate: "2026-12-20", endDate: "2026-12-31" };
    await createDelegation(db, input, ADMIN);
    await expect(createDelegation(db, { ...input, startDate: "2026-12-31", endDate: "2027-01-05" }, ADMIN)).rejects.toThrow(
      /rentang tanggal/,
    );

    const [row] = await db.select().from(schema.delegations).where(eq(schema.delegations.approverId, budi));
    await expect(deleteDelegation(db, row.id, ADMIN, ids.get("BS0003"))).rejects.toThrow(/tidak ditemukan/);
    await deleteDelegation(db, row.id, ADMIN, budi);
    expect(await db.$count(schema.delegations)).toBe(0);
  });
});
