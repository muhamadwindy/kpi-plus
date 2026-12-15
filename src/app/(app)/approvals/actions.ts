"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { toFormError } from "@/lib/action-errors";
import { db } from "@/lib/db";
import { approveSheet, rejectSheet } from "@/lib/sheets/approve";
import type { FormState } from "@/lib/validation/auth";
import { requireRole } from "@/lib/viewer";

const idSchema = z.coerce.number().int().positive();
const approveSchema = z.object({ note: z.string().trim().max(1000).transform((v) => v || null) });
const rejectSchema = z.object({
  reason: z.string().trim().min(10, "Alasan minimal 10 karakter, supaya pegawai tahu apa yang perlu diperbaiki.").max(1000),
  itemNotes: z.record(z.string(), z.string().trim().max(500, "Catatan per indikator maksimal 500 karakter")),
});

async function approver() {
  const viewer = await requireRole("approver");
  if (!viewer.employee) throw new Error("Atasan tanpa data pegawai");
  return { userId: viewer.user.id, employeeId: viewer.employee.id };
}

function refresh(sheetId: number) {
  revalidatePath("/approvals");
  revalidatePath(`/approvals/${sheetId}`);
}

export async function approveAction(sheetId: number, note: string): Promise<FormState> {
  const me = await approver();
  try {
    const id = idSchema.parse(sheetId);
    const input = approveSchema.parse({ note });
    const { status } = await db.$transaction((tx) => approveSheet(tx, id, me.employeeId, me.userId, input.note));
    refresh(id);
    return {
      success: status === "DONE" ? "Lembar disetujui final. Pegawai sudah diberi tahu." : "Lembar disetujui dan diteruskan ke atasan 2.",
    };
  } catch (err) {
    return toFormError(err, "approveAction");
  }
}

export async function rejectAction(sheetId: number, reason: string, itemNotes: Record<string, string>): Promise<FormState> {
  const me = await approver();
  const parsed = rejectSchema.safeParse({ reason, itemNotes });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    const id = idSchema.parse(sheetId);
    const notes = Object.fromEntries(Object.entries(parsed.data.itemNotes).map(([k, v]) => [Number(k), v]));
    await db.$transaction((tx) => rejectSheet(tx, id, me.employeeId, me.userId, parsed.data.reason, notes));
    refresh(id);
    return { success: "Lembar dikembalikan ke pegawai beserta catatannya." };
  } catch (err) {
    return toFormError(err, "rejectAction");
  }
}
