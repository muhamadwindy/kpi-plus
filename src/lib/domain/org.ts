type Level = "DIREKTORAT" | "DIVISI" | "BAGIAN";

const PARENT_LEVEL: Record<Level, Level | null> = {
  DIREKTORAT: null,
  DIVISI: "DIREKTORAT",
  BAGIAN: "DIVISI",
};

/** Pesan kesalahan jika pasangan level unit dan level induknya tidak sesuai hierarki, atau null jika valid. */
export function validateParent(level: Level, parentLevel: Level | null): string | null {
  const expected = PARENT_LEVEL[level];
  if (expected === null) return parentLevel ? "Direktorat tidak boleh punya unit induk" : null;
  if (!parentLevel) return `${level === "DIVISI" ? "Divisi" : "Bagian"} wajib punya unit induk`;
  if (parentLevel !== expected) return `Induk ${level.toLowerCase()} harus ${expected.toLowerCase()}`;
  return null;
}

export const LEVEL_ORDER: Record<Level, number> = { DIREKTORAT: 0, DIVISI: 1, BAGIAN: 2 };
