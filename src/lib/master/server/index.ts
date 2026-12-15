import "server-only";
import { asc } from "drizzle-orm";
import { kpiMaster, orgUnits, positions } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { type EntityKey, type EntityRow, type OptionMap, schemas } from "@/lib/master/entities";
import { MasterError, type MasterHandler, PG_UNIQUE, pgErrorCode } from "./common";
import { employeesHandler } from "./employees";
import type { ImportResult, RowError } from "@/lib/master/types";
import { kpiHandler } from "./kpi";
import { orgUnitsHandler } from "./org-units";
import { positionKpiHandler } from "./position-kpi";
import { positionsHandler } from "./positions";

export { MasterError, PG_FOREIGN_KEY, PG_UNIQUE, pgErrorCode } from "./common";

const handlers: { [K in EntityKey]: MasterHandler<K> } = {
  "org-units": orgUnitsHandler,
  positions: positionsHandler,
  employees: employeesHandler,
  kpi: kpiHandler,
  "position-kpi": positionKpiHandler,
};

export function getHandler<K extends EntityKey>(key: K): MasterHandler<K> {
  return handlers[key];
}

export async function listOptions(db: Db): Promise<OptionMap> {
  const [units, pos, kpis] = await Promise.all([
    db.select({ code: orgUnits.code, name: orgUnits.name }).from(orgUnits).orderBy(asc(orgUnits.code)),
    db.select({ code: positions.code, name: positions.name }).from(positions).orderBy(asc(positions.code)),
    db.select({ code: kpiMaster.code, name: kpiMaster.name }).from(kpiMaster).orderBy(asc(kpiMaster.code)),
  ]);
  const toOptions = (rows: { code: string; name: string }[]) =>
    rows.map((r) => ({ value: r.code, label: `${r.code} · ${r.name}` }));
  return { orgUnits: toOptions(units), positions: toOptions(pos), kpis: toOptions(kpis) };
}

export type { ImportResult, RowError };

/** Nomor baris di file: header = baris 1. */
const fileRow = (index: number) => index + 2;

export function validateRows<K extends EntityKey>(key: K, raw: Record<string, string>[]) {
  const schema = schemas[key];
  const rows: { row: number; data: EntityRow<K> }[] = [];
  const errors: RowError[] = [];
  raw.forEach((r, i) => {
    const parsed = schema.safeParse(r);
    if (parsed.success) rows.push({ row: fileRow(i), data: parsed.data as EntityRow<K> });
    else errors.push({ row: fileRow(i), message: parsed.error.issues.map((x) => `${String(x.path[0] ?? "")}: ${x.message}`).join("; ") });
  });
  return { rows, errors };
}

/**
 * Validasi semua baris dulu; jika ada yang salah tidak ada yang ditulis.
 * Penulisan dalam satu transaksi, jadi kesalahan referensi di tengah jalan juga membatalkan semuanya.
 */
export async function importRows<K extends EntityKey>(
  db: Db,
  key: K,
  raw: Record<string, string>[],
  actorId: string,
): Promise<ImportResult> {
  const { rows, errors } = validateRows(key, raw);
  if (errors.length) return { ok: false, errors: errors.slice(0, 50) };

  const handler = getHandler(key);
  const order = handler.sortForImport ? handler.sortForImport(rows.map((r) => r.data)) : rows.map((r) => r.data);
  const rowOf = new Map(rows.map((r) => [r.data, r.row]));

  const counts = { inserted: 0, updated: 0 };
  try {
    await db.transaction(async (tx) => {
      for (const data of order) {
        try {
          counts[await handler.save(tx, data, null, actorId)]++;
        } catch (err) {
          const where = `Baris ${rowOf.get(data)}`;
          if (err instanceof MasterError) throw new MasterError(`${where}: ${err.message}`);
          if (pgErrorCode(err) === PG_UNIQUE) throw new MasterError(`${where}: kode/email bentrok dengan data lain`);
          throw err;
        }
      }
    });
  } catch (err) {
    if (err instanceof MasterError) return { ok: false, errors: [{ row: 0, message: err.message }] };
    throw err;
  }
  return { ok: true, ...counts };
}
