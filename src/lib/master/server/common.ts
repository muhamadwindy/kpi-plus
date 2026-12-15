import "server-only";
import type { Db } from "@/lib/db/types";
import type { EntityKey, EntityRow } from "@/lib/master/entities";
import type { ListRow } from "@/lib/master/types";

/** Kesalahan yang pesannya aman ditampilkan ke user, opsional terkait satu field. */
export class MasterError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
  }
}

export const PG_UNIQUE = "23505";
export const PG_FOREIGN_KEY = "23503";

// Prisma membungkus pelanggaran constraint dengan kodenya sendiri.
const PRISMA_TO_PG: Record<string, string> = { P2002: PG_UNIQUE, P2003: PG_FOREIGN_KEY };

/**
 * Kode error Postgres (mis. 23505 unique, 23503 foreign key). Menelusuri error yang dibungkus
 * Prisma atau driver adapter-nya, dan menerjemahkan kode Prisma ke kode Postgres.
 */
export function pgErrorCode(err: unknown): string | undefined {
  let current: unknown = err;
  for (let depth = 0; current && depth < 5; depth++) {
    const { code, originalCode } = current as { code?: unknown; originalCode?: unknown };
    if (typeof code === "string" && PRISMA_TO_PG[code]) return PRISMA_TO_PG[code];
    if (typeof originalCode === "string" && /^[0-9A-Z]{5}$/.test(originalCode)) return originalCode;
    if (typeof code === "string" && /^[0-9]{2}[0-9A-Z]{3}$/.test(code)) return code;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

export type { ListRow };

export type SaveResult = "inserted" | "updated";

export type MasterHandler<K extends EntityKey> = {
  list(db: Db): Promise<ListRow[]>;
  /** id null = upsert berdasarkan kunci alami (kode/NIP), dipakai juga oleh import. */
  save(db: Db, row: EntityRow<K>, id: number | null, actorId: string): Promise<SaveResult>;
  remove(db: Db, id: number, actorId: string): Promise<void>;
  /** Urutan aman untuk import, mis. unit induk sebelum anaknya. */
  sortForImport?(rows: EntityRow<K>[]): EntityRow<K>[];
};

/** Ubah hasil query menjadi ListRow; kolom internal (mis. userId) bisa dibuang lewat omit. */
export function toListRow(row: { id: number } & Record<string, unknown>, omit: string[] = []): ListRow {
  const entries = Object.entries(row)
    .filter(([k]) => !omit.includes(k))
    .map(([k, v]) => [k, v === null || v === undefined ? "" : String(v)]);
  return Object.fromEntries(entries) as ListRow;
}

export function mustExist<T>(value: T | undefined, message: string, field?: string): T {
  if (value === undefined) throw new MasterError(message, field);
  return value;
}
