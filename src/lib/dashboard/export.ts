import "server-only";
import ExcelJS from "exceljs";
import { num } from "@/lib/db/convert";
import type { Db } from "@/lib/db/types";
import { STATUS_LABEL } from "@/lib/domain/workflow";
import { PERSPECTIVE_LABEL } from "@/lib/master/entities";

// Cegah formula injection saat file dibuka di Excel.
const safe = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

function addSheet(workbook: ExcelJS.Workbook, name: string, columns: { header: string; key: string; width: number }[]) {
  const sheet = workbook.addWorksheet(name);
  sheet.columns = columns;
  sheet.getRow(1).font = { bold: true };
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
  return sheet;
}

/** Workbook rekap satu periode: tab Ringkasan (satu baris per lembar) dan Detail Item. */
export async function periodWorkbook(db: Db, periodId: number) {
  const sheets = await db.kpiSheet.findMany({
    where: { periodId, status: { notIn: ["DRAFT", "PREVIEW"] } },
    select: {
      status: true,
      score: true,
      gradeLabel: true,
      submittedAt: true,
      employee: { select: { nip: true, name: true } },
      position: { select: { name: true, orgUnit: { select: { name: true } } } },
      approver1: { select: { name: true } },
      approver2: { select: { name: true } },
      items: {
        select: { source: true, name: true, perspective: true, unit: true, weight: true, target: true, actual: true, achievement: true, score: true },
        orderBy: [{ source: "asc" }, { id: "asc" }],
      },
    },
    orderBy: { employee: { nip: "asc" } },
  });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "KPI Plus";
  const summary = addSheet(workbook, "Ringkasan", [
    { header: "NIP", key: "nip", width: 10 },
    { header: "Nama", key: "name", width: 28 },
    { header: "Posisi", key: "position", width: 30 },
    { header: "Unit", key: "unit", width: 28 },
    { header: "Status", key: "status", width: 16 },
    { header: "Atasan 1", key: "approver1", width: 24 },
    { header: "Atasan 2", key: "approver2", width: 24 },
    { header: "Skor", key: "score", width: 8 },
    { header: "Predikat", key: "grade", width: 12 },
    { header: "Disubmit", key: "submittedAt", width: 18 },
  ]);
  const detail = addSheet(workbook, "Detail Item", [
    { header: "NIP", key: "nip", width: 10 },
    { header: "Nama", key: "name", width: 28 },
    { header: "Indikator", key: "item", width: 40 },
    { header: "Sumber", key: "source", width: 9 },
    { header: "Perspektif", key: "perspective", width: 24 },
    { header: "Satuan", key: "unit", width: 10 },
    { header: "Bobot", key: "weight", width: 8 },
    { header: "Target", key: "target", width: 10 },
    { header: "Realisasi", key: "actual", width: 10 },
    { header: "Capaian (%)", key: "achievement", width: 12 },
    { header: "Skor", key: "score", width: 8 },
  ]);

  for (const s of sheets) {
    summary.addRow({
      nip: s.employee.nip,
      name: safe(s.employee.name),
      position: safe(s.position.name),
      unit: safe(s.position.orgUnit.name),
      status: STATUS_LABEL[s.status],
      approver1: safe(s.approver1?.name ?? ""),
      approver2: safe(s.approver2?.name ?? ""),
      score: num(s.score),
      grade: s.gradeLabel ?? "",
      submittedAt: s.submittedAt,
    });
    for (const i of s.items) {
      detail.addRow({
        nip: s.employee.nip,
        name: safe(s.employee.name),
        item: safe(i.name),
        source: i.source === "MASTER" ? "Master" : "Custom",
        perspective: PERSPECTIVE_LABEL[i.perspective],
        unit: safe(i.unit),
        weight: num(i.weight),
        target: num(i.target),
        actual: num(i.actual),
        achievement: num(i.achievement),
        score: num(i.score),
      });
    }
  }
  summary.getColumn("submittedAt").numFmt = "dd/mm/yyyy hh:mm";
  return { buffer: new Uint8Array(await workbook.xlsx.writeBuffer()), rows: sheets.length };
}
