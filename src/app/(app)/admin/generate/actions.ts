"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { toFormError } from "@/lib/action-errors";
import { db } from "@/lib/db";
import { WorkflowError } from "@/lib/domain/workflow";
import { blastSheets, generateSheets } from "@/lib/sheets/generate";
import type { FormState } from "@/lib/validation/auth";
import { requireRole } from "@/lib/viewer";

const idSchema = z.coerce.number().int().positive();

function fail(err: unknown, context: string): FormState {
  if (err instanceof WorkflowError) return { error: err.message };
  return toFormError(err, context);
}

export async function generateAction(periodId: number, employeeId?: number): Promise<FormState> {
  const { user } = await requireRole("admin");
  try {
    const pid = idSchema.parse(periodId);
    const eid = employeeId === undefined ? undefined : idSchema.parse(employeeId);
    const r = await db.$transaction((tx) => generateSheets(tx, pid, user.id, eid));
    revalidatePath("/admin/generate");
    if (eid) return { success: "Lembar di-generate ulang dari data master terbaru." };
    const parts = [`${r.created} lembar baru`, `${r.regenerated} di-generate ulang`];
    if (r.skipped) parts.push(`${r.skipped} sudah berjalan (dilewati)`);
    return { success: `Generate selesai: ${parts.join(", ")}.` };
  } catch (err) {
    return fail(err, "generateAction");
  }
}

export async function blastAction(periodId: number): Promise<FormState> {
  const { user } = await requireRole("admin");
  try {
    const r = await db.$transaction((tx) => blastSheets(tx, idSchema.parse(periodId), user.id));
    revalidatePath("/admin/generate");
    return { success: `${r.blasted} lembar dikirim ke pegawai. Notifikasi sudah terkirim.` };
  } catch (err) {
    return fail(err, "blastAction");
  }
}
