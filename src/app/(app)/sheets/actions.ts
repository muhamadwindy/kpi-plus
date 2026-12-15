"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { toFormError } from "@/lib/action-errors";
import { db } from "@/lib/db";
import { resetSheet, saveSheetItems, setEvidence, submitSheet, undoReset } from "@/lib/sheets/fill";
import { deleteFile, saveFile } from "@/lib/storage";
import type { FormState } from "@/lib/validation/auth";
import { EVIDENCE_MAX_BYTES, EVIDENCE_TYPES, sheetItemsSchema } from "@/lib/validation/sheet";
import { requireRole } from "@/lib/viewer";

const idSchema = z.coerce.number().int().positive();

async function owner() {
  const viewer = await requireRole("employee");
  return { userId: viewer.user.id, employeeId: viewer.employee!.id };
}

function refresh(sheetId: number) {
  revalidatePath(`/sheets/${sheetId}`);
  revalidatePath("/sheets");
}

export type SaveSheetState = FormState & { itemErrors?: Record<number, string> };

export async function saveSheetAction(sheetId: number, items: unknown): Promise<SaveSheetState> {
  const me = await owner();
  const parsed = sheetItemsSchema.safeParse(items);
  if (!parsed.success) {
    // Pesan per baris, supaya form bisa menandai indikator yang salah.
    const itemErrors: Record<number, string> = {};
    for (const issue of parsed.error.issues) {
      const row = issue.path[0];
      if (typeof row === "number" && !(row in itemErrors)) itemErrors[row] = issue.message;
    }
    return { error: "Periksa kembali isian yang ditandai.", itemErrors };
  }
  try {
    const id = idSchema.parse(sheetId);
    const { removedEvidence } = await db.$transaction((tx) => saveSheetItems(tx, id, me.employeeId, parsed.data));
    await Promise.all(removedEvidence.map(deleteFile));
    refresh(id);
    return { success: "Lembar disimpan." };
  } catch (err) {
    return toFormError(err, "saveSheetAction");
  }
}

export async function submitSheetAction(sheetId: number): Promise<FormState> {
  const me = await owner();
  try {
    const id = idSchema.parse(sheetId);
    await db.$transaction((tx) => submitSheet(tx, id, me.employeeId, me.userId));
    refresh(id);
    return { success: "Lembar dikirim ke atasan 1. Atasan sudah mendapat notifikasi." };
  } catch (err) {
    return toFormError(err, "submitSheetAction");
  }
}

export async function resetSheetAction(sheetId: number): Promise<FormState> {
  const me = await owner();
  try {
    const id = idSchema.parse(sheetId);
    await db.$transaction((tx) => resetSheet(tx, id, me.employeeId, me.userId));
    refresh(id);
    return { success: "Isian dikosongkan. Gunakan Batalkan reset bila ingin mengembalikannya." };
  } catch (err) {
    return toFormError(err, "resetSheetAction");
  }
}

export async function undoResetAction(sheetId: number): Promise<FormState> {
  const me = await owner();
  try {
    const id = idSchema.parse(sheetId);
    await db.$transaction((tx) => undoReset(tx, id, me.employeeId, me.userId));
    refresh(id);
    return { success: "Isian sebelum reset dikembalikan." };
  } catch (err) {
    return toFormError(err, "undoResetAction");
  }
}

export async function uploadEvidenceAction(sheetId: number, itemId: number, formData: FormData): Promise<FormState> {
  const me = await owner();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih file terlebih dahulu." };
  const ext = EVIDENCE_TYPES[file.type];
  if (!ext) return { error: "Format file harus PDF, PNG, JPG, atau WEBP." };
  if (file.size > EVIDENCE_MAX_BYTES) return { error: "Ukuran file maksimal 4 MB." };

  let stored: string | null = null;
  try {
    const sid = idSchema.parse(sheetId);
    const iid = idSchema.parse(itemId);
    // Nama file asli tidak dipakai di path supaya tidak ada karakter aneh atau data pribadi di URL.
    stored = await saveFile(`evidence/${sid}/${iid}-${crypto.randomUUID()}.${ext}`, file);
    const previous = await db.$transaction((tx) => setEvidence(tx, sid, iid, me.employeeId, stored));
    if (previous) await deleteFile(previous);
    refresh(sid);
    return { success: "Bukti dukung diunggah." };
  } catch (err) {
    if (stored) await deleteFile(stored);
    return toFormError(err, "uploadEvidenceAction");
  }
}

export async function removeEvidenceAction(sheetId: number, itemId: number): Promise<FormState> {
  const me = await owner();
  try {
    const sid = idSchema.parse(sheetId);
    const previous = await db.$transaction((tx) => setEvidence(tx, sid, idSchema.parse(itemId), me.employeeId, null));
    if (previous) await deleteFile(previous);
    refresh(sid);
    return { success: "Bukti dukung dihapus." };
  } catch (err) {
    return toFormError(err, "removeEvidenceAction");
  }
}
