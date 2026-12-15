// Penentuan atasan 1 dan 2 dari struktur organisasi.
type Level = "DIREKTORAT" | "DIVISI" | "BAGIAN";
type Grade = "STAF" | "KABAG" | "KADIV" | "DIREKTUR";

export type OrgUnit = { id: number; level: Level; parentId: number | null };
export type OrgEmployee = { id: number; unitId: number; grade: Grade };
export type SuggestedRoute = { approver1Id: number | null; approver2Id: number | null };

/** Grade pimpinan untuk setiap level unit. */
const HEAD_GRADE: Record<Level, Grade> = { DIREKTORAT: "DIREKTUR", DIVISI: "KADIV", BAGIAN: "KABAG" };

/**
 * Atasan 1 = pimpinan unit terdekat di atas pegawai (pimpinan unitnya sendiri, atau unit induk jika
 * dia sendiri pimpinannya). Atasan 2 = pimpinan unit di atas unit atasan 1. Jabatan kosong dilewati.
 * Hanya pegawai aktif yang boleh dimasukkan.
 */
export function suggestRoutes(units: OrgUnit[], employees: OrgEmployee[]): Map<number, SuggestedRoute> {
  const unitById = new Map(units.map((u) => [u.id, u]));
  const headOf = new Map<number, number>();
  for (const e of employees) {
    const unit = unitById.get(e.unitId);
    // Jika ada dua pimpinan di satu unit, ambil id terkecil agar hasilnya stabil.
    if (unit && e.grade === HEAD_GRADE[unit.level] && !(headOf.get(unit.id)! < e.id)) headOf.set(unit.id, e.id);
  }

  /** Pimpinan pertama mulai dari unit `start` ke atas yang bukan `exclude`. Mengembalikan juga unitnya. */
  function headFrom(start: number | null, exclude: number) {
    const seen = new Set<number>();
    for (let id = start; id !== null && !seen.has(id); id = unitById.get(id)?.parentId ?? null) {
      seen.add(id);
      const head = headOf.get(id);
      if (head !== undefined && head !== exclude) return { head, unitId: id };
    }
    return null;
  }

  const result = new Map<number, SuggestedRoute>();
  for (const e of employees) {
    const first = headFrom(e.unitId, e.id);
    const second = first ? headFrom(unitById.get(first.unitId)?.parentId ?? null, e.id) : null;
    result.set(e.id, { approver1Id: first?.head ?? null, approver2Id: second?.head ?? null });
  }
  return result;
}

/** Pesan kesalahan rute, atau null jika valid. */
export function validateRoute(employeeId: number, approver1Id: number | null, approver2Id: number | null): string | null {
  if (approver1Id === null) return approver2Id === null ? null : "Atasan 2 hanya bisa diisi jika atasan 1 ada";
  if (approver1Id === employeeId || approver2Id === employeeId) return "Pegawai tidak bisa menjadi atasan dirinya sendiri";
  if (approver1Id === approver2Id) return "Atasan 1 dan atasan 2 harus orang yang berbeda";
  return null;
}
