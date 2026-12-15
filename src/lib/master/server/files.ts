import "server-only";
import ExcelJS from "exceljs";
import { parseCsv } from "@/lib/db/seed/csv";
import type { EntityDef } from "@/lib/master/entities";
import { MasterError } from "./common";

export const MAX_IMPORT_BYTES = 1024 * 1024;
export const MAX_IMPORT_ROWS = 2000;

function cellToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object") {
    if ("result" in value) return cellToString(value.result as ExcelJS.CellValue);
    if ("richText" in value) return value.richText.map((r) => r.text).join("");
    if ("text" in value) return String(value.text);
    return "";
  }
  return String(value).trim();
}

async function parseXlsx(buffer: ArrayBuffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) return [];
  const rows: string[][] = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const values: string[] = [];
    for (let c = 1; c <= sheet.columnCount; c++) values.push(cellToString(row.getCell(c).value));
    rows.push(values);
  });
  const [header, ...body] = rows;
  if (!header) return [];
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), r[i] ?? ""])));
}

/** Baca file upload (.csv / .xlsx) menjadi baris berkunci header. */
export async function parseUpload(file: File): Promise<Record<string, string>[]> {
  if (file.size === 0) throw new MasterError("File kosong.");
  if (file.size > MAX_IMPORT_BYTES) throw new MasterError("Ukuran file maksimal 1 MB.");
  const name = file.name.toLowerCase();

  let rows: Record<string, string>[];
  if (name.endsWith(".csv")) rows = parseCsv(await file.text());
  else if (name.endsWith(".xlsx")) rows = await parseXlsx(await file.arrayBuffer()).catch(() => {
    throw new MasterError("File Excel tidak bisa dibaca.");
  });
  else throw new MasterError("Format file harus .csv atau .xlsx.");

  if (rows.length === 0) throw new MasterError("File tidak berisi data.");
  if (rows.length > MAX_IMPORT_ROWS) throw new MasterError(`Maksimal ${MAX_IMPORT_ROWS} baris per import.`);
  return rows;
}

// Cegah CSV/formula injection saat file dibuka di Excel.
const safeCell = (v: string) => (/^[=+@\t\r]/.test(v) ? `'${v}` : v);

export function toCsv(def: EntityDef, rows: Record<string, string>[]) {
  const header = def.fields.map((f) => f.name);
  const escape = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = [header, ...rows.map((r) => header.map((h) => safeCell(r[h] ?? "")))];
  // BOM agar Excel membaca UTF-8 dengan benar.
  return "﻿" + lines.map((l) => l.map(escape).join(",")).join("\r\n") + "\r\n";
}

export async function toXlsx(def: EntityDef, rows: Record<string, string>[]) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(def.label.slice(0, 31));
  sheet.columns = def.fields.map((f) => ({ header: f.name, key: f.name, width: Math.max(14, f.label.length + 6) }));
  sheet.getRow(1).font = { bold: true };
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  for (const r of rows) {
    sheet.addRow(
      Object.fromEntries(
        def.fields.map((f) => {
          const v = r[f.name] ?? "";
          return [f.name, f.type === "number" && v !== "" ? Number(v) : safeCell(v)];
        }),
      ),
    );
  }
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
