import { and, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";
import { autoFillRoutes } from "@/lib/routes/server";
import { createTestDb } from "@/test/db";
import { blastSheets, generateSheets, getPreview } from "./generate";

let db: Awaited<ReturnType<typeof createTestDb>>;
let periodId: number;
const ADMIN = "usr_bs9999";

async function employeeId(nip: string) {
  const [e] = await db.select({ id: schema.employees.id }).from(schema.employees).where(eq(schema.employees.nip, nip));
  return e.id;
}

beforeAll(async () => {
  db = await createTestDb();
  const [p] = await db
    .insert(schema.periods)
    .values({ year: 2027, name: "Penilaian KPI 2027", openDate: "2027-01-15", closeDate: "2027-12-31" })
    .returning();
  periodId = p.id;
  await autoFillRoutes(db, periodId, false, ADMIN);
});

describe("generate → preview → blast", () => {
  it("membuat lembar PREVIEW untuk pegawai yang punya rute, lengkap dengan item dari mapping posisi", async () => {
    expect(await generateSheets(db, periodId, ADMIN)).toEqual({ created: 26, regenerated: 0, skipped: 0 });

    const { preview, withoutRoute, notGenerated } = await getPreview(db, periodId);
    expect(preview).toHaveLength(26);
    expect(preview.every((s) => s.weight === 100 && s.issues.length === 0)).toBe(true);
    expect(withoutRoute.map((e) => e.nip).sort()).toEqual(["BS0001", "BS0002"]); // direktur
    expect(notGenerated).toHaveLength(0);
  });

  it("generate ulang mengambil data master terbaru dan menandai bobot yang tidak 100", async () => {
    const [mapping] = await db
      .select()
      .from(schema.positionKpi)
      .innerJoin(schema.positions, eq(schema.positions.id, schema.positionKpi.positionId))
      .where(eq(schema.positions.code, "P-STAF-KRT"))
      .limit(1);
    await db.update(schema.positionKpi).set({ weight: mapping.position_kpi.weight + 5 }).where(eq(schema.positionKpi.id, mapping.position_kpi.id));

    const dewi = await employeeId("BS0008");
    expect(await generateSheets(db, periodId, ADMIN, dewi)).toEqual({ created: 0, regenerated: 1, skipped: 0 });
    const sheet = (await getPreview(db, periodId)).preview.find((s) => s.employeeId === dewi)!;
    expect(sheet.weight).toBe(105);
    expect(sheet.issues[0]).toMatch(/Total bobot 105/);

    // Blast ditolak selama ada lembar bermasalah.
    await db.update(schema.periods).set({ status: "OPEN" }).where(eq(schema.periods.id, periodId));
    await expect(blastSheets(db, periodId, ADMIN)).rejects.toThrow(/masih bermasalah/);

    await db.update(schema.positionKpi).set({ weight: mapping.position_kpi.weight }).where(eq(schema.positionKpi.id, mapping.position_kpi.id));
    await generateSheets(db, periodId, ADMIN);
  });

  it("blast memindahkan semua lembar ke self assessment, mencatat riwayat, dan mengirim notifikasi", async () => {
    expect(await blastSheets(db, periodId, ADMIN)).toEqual({ blasted: 26 });

    const sheets = await db.select().from(schema.kpiSheets).where(eq(schema.kpiSheets.periodId, periodId));
    expect(sheets.every((s) => s.status === "SELF_ASSESSMENT")).toBe(true);

    const [dewiUser] = await db.select().from(schema.user).where(eq(schema.user.email, "dewi.lestari@banksulistiyo.id"));
    const notes = await db
      .select()
      .from(schema.notifications)
      .where(and(eq(schema.notifications.userId, dewiUser.id), eq(schema.notifications.title, "Lembar KPI 2027 siap diisi")));
    expect(notes).toHaveLength(1);
  });

  it("lembar yang sudah di-blast tidak ikut generate ulang", async () => {
    expect(await generateSheets(db, periodId, ADMIN)).toEqual({ created: 0, regenerated: 0, skipped: 26 });
  });

  it("perubahan master setelah generate tidak mengubah item lembar", async () => {
    await db.update(schema.kpiMaster).set({ name: "Nama baru" }).where(eq(schema.kpiMaster.code, "FIN-01"));
    const renamed = await db.select().from(schema.kpiSheetItems).where(eq(schema.kpiSheetItems.name, "Nama baru"));
    expect(renamed).toHaveLength(0);
  });
});
