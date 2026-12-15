/** Baris datar untuk tabel/export: nilai sesuai header CSV (termasuk id), null ditulis sebagai string kosong. */
export type ListRow = Record<string, string> & { id: string };

/** Nama yang mudah dibaca untuk satu baris, dipakai di label tombol dan konfirmasi. */
export const rowLabel = (row: ListRow) => row.name ?? `${row.position_code} → ${row.kpi_code}`;

export type RowError = { row: number; message: string };

export type ImportResult = { ok: true; inserted: number; updated: number } | { ok: false; errors: RowError[] };
