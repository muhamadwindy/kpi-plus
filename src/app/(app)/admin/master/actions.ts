"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { isEntityKey, schemas } from "@/lib/master/entities";
import {
  getHandler,
  type ImportResult,
  importRows,
  MasterError,
  PG_FOREIGN_KEY,
  PG_UNIQUE,
  pgErrorCode,
} from "@/lib/master/server";
import { parseUpload } from "@/lib/master/server/files";
import type { FormState } from "@/lib/validation/auth";
import { requireRole } from "@/lib/viewer";

const idSchema = z.coerce.number().int().positive();

/** values: isian terakhir, karena React mengosongkan form setelah action selesai. */
export type MasterFormState = FormState & { values?: Record<string, string> };

function friendly(err: unknown, context: string): FormState {
  if (err instanceof MasterError) {
    return err.field ? { fieldErrors: { [err.field]: [err.message] } } : { error: err.message };
  }
  const code = pgErrorCode(err);
  if (code === PG_UNIQUE) return { error: "Kode atau email sudah dipakai data lain." };
  if (code === PG_FOREIGN_KEY) return { error: "Data masih dipakai oleh data lain." };
  console.error(context, err);
  return { error: "Terjadi kesalahan. Coba lagi beberapa saat." };
}

export async function saveMasterAction(
  entity: string,
  id: string | null,
  _prev: MasterFormState,
  formData: FormData,
): Promise<MasterFormState> {
  const { user } = await requireRole("admin");
  if (!isEntityKey(entity)) return { error: "Data tidak dikenal." };
  const values = Object.fromEntries(
    [...formData.entries()].filter(([, v]) => typeof v === "string") as [string, string][],
  );
  const parsed = schemas[entity].safeParse(values);
  if (!parsed.success) return { values, fieldErrors: z.flattenError(parsed.error as z.ZodError).fieldErrors };

  try {
    const rowId = id === null ? null : idSchema.parse(id);
    // Satu transaksi supaya data dan audit log selalu konsisten.
    await db.transaction((tx) => getHandler(entity).save(tx, parsed.data as never, rowId, user.id));
  } catch (err) {
    return { values, ...friendly(err, "saveMasterAction") };
  }
  revalidatePath("/admin/master", "layout");
  return { success: id ? "Perubahan disimpan." : "Data ditambahkan." };
}

export async function deleteMasterAction(entity: string, id: string): Promise<FormState> {
  const { user } = await requireRole("admin");
  if (!isEntityKey(entity)) return { error: "Data tidak dikenal." };
  try {
    await db.transaction((tx) => getHandler(entity).remove(tx, idSchema.parse(id), user.id));
  } catch (err) {
    return friendly(err, "deleteMasterAction");
  }
  revalidatePath("/admin/master", "layout");
  return { success: "Data dihapus." };
}

export async function importMasterAction(entity: string, formData: FormData): Promise<ImportResult> {
  const { user } = await requireRole("admin");
  if (!isEntityKey(entity)) return { ok: false, errors: [{ row: 0, message: "Data tidak dikenal." }] };
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, errors: [{ row: 0, message: "Pilih file terlebih dahulu." }] };

  try {
    const result = await importRows(db, entity, await parseUpload(file), user.id);
    if (result.ok) revalidatePath("/admin/master", "layout");
    return result;
  } catch (err) {
    const { error } = friendly(err, "importMasterAction");
    return { ok: false, errors: [{ row: 0, message: error ?? "Import gagal." }] };
  }
}
