"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { toFormError } from "@/lib/action-errors";
import { db } from "@/lib/db";
import { STATUS_LABEL } from "@/lib/domain/workflow";
import { changeApprovers, rollbackSheet } from "@/lib/sheets/admin-workflow";
import type { FormState } from "@/lib/validation/auth";
import { requireRole } from "@/lib/viewer";

const idSchema = z.coerce.number().int().positive();
const reasonSchema = z.string().trim().min(10, "Alasan minimal 10 karakter, karena tercatat di riwayat dan dikirim ke pihak terkait.").max(1000);
const optionalId = z
  .string()
  .transform((v) => (v ? Number(v) : null))
  .pipe(z.number().int().positive().nullable());

function refresh(sheetId: number) {
  revalidatePath(`/approvals/${sheetId}`);
  revalidatePath("/admin/sheets");
  revalidatePath("/approvals");
}

export async function rollbackAction(sheetId: number, reason: string): Promise<FormState> {
  const { user } = await requireRole("admin");
  const parsed = reasonSchema.safeParse(reason);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    const id = idSchema.parse(sheetId);
    const { status } = await db.$transaction((tx) => rollbackSheet(tx, id, user.id, parsed.data));
    refresh(id);
    return { success: `Lembar dimundurkan ke "${STATUS_LABEL[status]}". Pihak terkait sudah diberi tahu.` };
  } catch (err) {
    return toFormError(err, "rollbackAction");
  }
}

export async function changeApproversAction(
  sheetId: number,
  input: { approver1Id: string; approver2Id: string; reason: string },
): Promise<FormState> {
  const { user } = await requireRole("admin");
  const parsed = z.object({ approver1Id: optionalId, approver2Id: optionalId, reason: reasonSchema }).safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    const id = idSchema.parse(sheetId);
    await db.$transaction((tx) => changeApprovers(tx, id, user.id, parsed.data));
    refresh(id);
    return { success: "Atasan diganti. Atasan baru dan pegawai sudah diberi tahu." };
  } catch (err) {
    return toFormError(err, "changeApproversAction");
  }
}
