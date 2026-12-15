import ExcelJS from "exceljs";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDb } from "@/test/db";
import { adminDashboard, appreciationBoard, employeeDashboard } from "./queries";

vi.mock("server-only", () => ({}));
const { periodWorkbook } = await import("./export");

let db: Awaited<ReturnType<typeof createTestDb>>;
const periodOf = (year: number) => db.period.findUniqueOrThrow({ where: { year } });

beforeAll(async () => {
  db = await createTestDb();
});

describe("dashboard admin", () => {
  it("periode 2025 (semua DONE): semua lembar terhitung di predikat, unit, dan perspektif", async () => {
    const period = await periodOf(2025);
    const d = await adminDashboard(db, period.id);
    expect(d.total).toBeGreaterThan(0);
    expect(d.doneCount).toBe(d.total);
    expect(d.statuses.find((s) => s.status === "DONE")?.count).toBe(d.total);
    expect(d.grades.reduce((a, g) => a + g.count, 0)).toBe(d.total);
    expect(d.units.reduce((a, u) => a + u.count, 0)).toBe(d.total);
    expect(d.perspectives.every((p) => p.average !== null && p.average <= 120)).toBe(true);
    expect(d.stuck).toEqual([]);
  });

  it("periode 2026: lembar di approval dianggap tertahan setelah 7 hari", async () => {
    const period = await periodOf(2026);
    const waiting = await db.kpiSheet.count({ where: { periodId: period.id, status: { in: ["APPROVAL_1", "APPROVAL_2"] } } });
    expect(waiting).toBeGreaterThan(0);

    expect((await adminDashboard(db, period.id, new Date())).stuck).toHaveLength(0);
    const later = new Date(Date.now() + 8 * 86_400_000);
    const d = await adminDashboard(db, period.id, later);
    expect(d.stuck).toHaveLength(waiting);
    expect(d.stuck.every((s) => s.days >= 7 && s.approver)).toBe(true);
    expect(d.statuses.reduce((a, s) => a + s.count, 0)).toBe(d.total);
  });
});

describe("dashboard pegawai", () => {
  it("tren berisi lembar 2025 dan 2026 berurutan, rincian dari lembar terbaru", async () => {
    const emp = await db.employee.findUniqueOrThrow({ where: { nip: "BS0021" } });
    const d = await employeeDashboard(db, emp.id);
    expect(d.trend.map((t) => t.year)).toEqual([2025, 2026]);
    expect(d.trend[0].score).not.toBeNull();
    expect(d.current?.period).toContain("2026");
    expect(d.current?.items.length).toBeGreaterThan(0);
  });
});

describe("papan apresiasi", () => {
  it("memakai periode terbaru yang punya lembar selesai, urut skor tertinggi", async () => {
    const board = await appreciationBoard(db);
    expect(board).not.toBeNull();
    expect(board!.period).toContain("2026");
    expect(board!.people.length).toBeLessThanOrEqual(5);
    expect(board!.units.length).toBeLessThanOrEqual(3);
    const scores = board!.people.map((p) => p.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    const units = board!.units.map((u) => u.average);
    expect(units).toEqual([...units].sort((a, b) => b - a));
  });
});

describe("export Excel", () => {
  it("tab Ringkasan berisi satu baris per lembar dan Detail Item satu baris per indikator", async () => {
    const period = await periodOf(2025);
    const { buffer, rows } = await periodWorkbook(db, period.id);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer.buffer as ArrayBuffer);

    const summary = wb.getWorksheet("Ringkasan")!;
    expect(summary.rowCount - 1).toBe(rows);
    expect(summary.getRow(1).getCell(1).value).toBe("NIP");

    const items = await db.kpiSheetItem.count({ where: { sheet: { periodId: period.id } } });
    expect(wb.getWorksheet("Detail Item")!.rowCount - 1).toBe(items);
  });
});
