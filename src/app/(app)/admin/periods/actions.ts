"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { toFormError } from "@/lib/action-errors";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/db/queries/audit";
import { countSheets, getPeriod } from "@/lib/db/queries/periods";
import { periods } from "@/lib/db/schema";
import { canTransitionPeriod, type PeriodStatus } from "@/lib/domain/period";
import { MasterError } from "@/lib/master/server/common";
import type { FormState } from "@/lib/validation/auth";
import { periodSchema } from "@/lib/validation/period";
import { requireRole } from "@/lib/viewer";

const idSchema = z.coerce.number().int().positive();
const statusSchema = z.enum(["DRAFT", "OPEN", "CLOSED"]);

export type PeriodFormState = FormState & { values?: Record<string, string> };

export async function savePeriodAction(id: number | null, _prev: PeriodFormState, formData: FormData): Promise<PeriodFormState> {
  const { user } = await requireRole("admin");
  const values = Object.fromEntries(formData) as Record<string, string>;
  const parsed = periodSchema.safeParse(values);
  if (!parsed.success) return { values, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const { year, name, open_date, close_date } = parsed.data;
  const data = { year, name, openDate: open_date, closeDate: close_date };

  try {
    await db.transaction(async (tx) => {
      const [sameYear] = await tx.select({ id: periods.id }).from(periods).where(eq(periods.year, year));
      if (sameYear && sameYear.id !== id) throw new MasterError("Periode untuk tahun ini sudah ada", "year");
      if (id === null) {
        const [row] = await tx.insert(periods).values(data).returning({ id: periods.id });
        await writeAudit(tx, { actorId: user.id, entity: "periods", entityId: row.id, before: null, after: data });
        return;
      }
      const existing = await getPeriod(tx, idSchema.parse(id));
      if (!existing) throw new MasterError("Periode tidak ditemukan");
      if (existing.status === "CLOSED") throw new MasterError("Periode yang sudah ditutup tidak bisa diubah. Buka kembali dulu.");
      await tx.update(periods).set(data).where(eq(periods.id, existing.id));
      await writeAudit(tx, { actorId: user.id, entity: "periods", entityId: existing.id, before: existing, after: data });
    });
  } catch (err) {
    return { values, ...toFormError(err, "savePeriodAction") };
  }
  revalidatePath("/admin/periods");
  return { success: id === null ? "Periode dibuat." : "Periode disimpan." };
}

export async function setPeriodStatusAction(id: number, to: PeriodStatus): Promise<FormState> {
  const { user } = await requireRole("admin");
  try {
    const target = statusSchema.parse(to);
    await db.transaction(async (tx) => {
      const existing = await getPeriod(tx, idSchema.parse(id));
      if (!existing) throw new MasterError("Periode tidak ditemukan");
      if (!canTransitionPeriod(existing.status, target)) throw new MasterError("Perubahan status ini tidak diizinkan.");
      await tx.update(periods).set({ status: target }).where(eq(periods.id, existing.id));
      await writeAudit(tx, {
        actorId: user.id,
        entity: "periods",
        entityId: existing.id,
        before: { status: existing.status },
        after: { status: target },
      });
    });
  } catch (err) {
    return toFormError(err, "setPeriodStatusAction");
  }
  revalidatePath("/admin/periods");
  return { success: to === "CLOSED" ? "Periode ditutup. Lembar terkunci." : "Periode dibuka." };
}

export async function deletePeriodAction(id: number): Promise<FormState> {
  const { user } = await requireRole("admin");
  try {
    await db.transaction(async (tx) => {
      const existing = await getPeriod(tx, idSchema.parse(id));
      if (!existing) throw new MasterError("Periode tidak ditemukan");
      if (existing.status !== "DRAFT") throw new MasterError("Hanya periode berstatus draf yang bisa dihapus.");
      if ((await countSheets(tx, existing.id)) > 0) throw new MasterError("Periode sudah punya lembar KPI.");
      // Rute approval periode ini ikut terhapus (cascade).
      await tx.delete(periods).where(eq(periods.id, existing.id));
      await writeAudit(tx, { actorId: user.id, entity: "periods", entityId: existing.id, before: existing, after: null });
    });
  } catch (err) {
    return toFormError(err, "deletePeriodAction");
  }
  revalidatePath("/admin/periods");
  return { success: "Periode dihapus." };
}
