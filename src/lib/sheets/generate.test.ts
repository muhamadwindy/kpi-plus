import { beforeAll, describe, expect, it } from "vitest";
import { fromDateString } from "@/lib/db/convert";
import { autoFillRoutes } from "@/lib/routes/server";
import { createTestDb } from "@/test/db";
import { blastSheets, generateSheets, getPreview } from "./generate";

let db: Awaited<ReturnType<typeof createTestDb>>;
let periodId: number;
const ADMIN = "usr_bs9999";

async function employeeId(nip: string) {
  return (await db.employee.findUniqueOrThrow({ select: { id: true }, where: { nip } })).id;
}

beforeAll(async () => {
  db = await createTestDb();
  const p = await db.period.create({
    data: {
      year: 2027,
      name: "Penilaian KPI 2027",
      openDate: fromDateString("2027-01-15"),
      closeDate: fromDateString("2027-12-31"),
    },
  });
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
    const mapping = await db.positionKpi.findFirstOrThrow({ where: { position: { code: "P-STAF-KRT" } } });
    await db.positionKpi.update({ where: { id: mapping.id }, data: { weight: { increment: 5 } } });

    const dewi = await employeeId("BS0008");
    expect(await generateSheets(db, periodId, ADMIN, dewi)).toEqual({ created: 0, regenerated: 1, skipped: 0 });
    const sheet = (await getPreview(db, periodId)).preview.find((s) => s.employeeId === dewi)!;
    expect(sheet.weight).toBe(105);
    expect(sheet.issues[0]).toMatch(/Total bobot 105/);

    // Blast ditolak selama ada lembar bermasalah.
    await db.period.update({ where: { id: periodId }, data: { status: "OPEN" } });
    await expect(blastSheets(db, periodId, ADMIN)).rejects.toThrow(/masih bermasalah/);

    await db.positionKpi.update({ where: { id: mapping.id }, data: { weight: mapping.weight } });
    await generateSheets(db, periodId, ADMIN);
  });

  it("blast memindahkan semua lembar ke self assessment, mencatat riwayat, dan mengirim notifikasi", async () => {
    expect(await blastSheets(db, periodId, ADMIN)).toEqual({ blasted: 26 });

    const sheets = await db.kpiSheet.findMany({ where: { periodId } });
    expect(sheets.every((s) => s.status === "SELF_ASSESSMENT")).toBe(true);

    const notes = await db.notification.findMany({
      where: { user: { email: "dewi.lestari@banksulistiyo.id" }, title: "Lembar KPI 2027 siap diisi" },
    });
    expect(notes).toHaveLength(1);
  });

  it("lembar yang sudah di-blast tidak ikut generate ulang", async () => {
    expect(await generateSheets(db, periodId, ADMIN)).toEqual({ created: 0, regenerated: 0, skipped: 26 });
  });

  it("perubahan master setelah generate tidak mengubah item lembar", async () => {
    await db.kpiMaster.update({ where: { code: "FIN-01" }, data: { name: "Nama baru" } });
    expect(await db.kpiSheetItem.count({ where: { name: "Nama baru" } })).toBe(0);
  });
});
