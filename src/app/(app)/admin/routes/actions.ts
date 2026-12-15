"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { toFormError } from "@/lib/action-errors";
import { db } from "@/lib/db";
import { getPeriod } from "@/lib/db/queries/periods";
import type { Db } from "@/lib/db/types";
import { isPeriodLocked } from "@/lib/domain/period";
import { MasterError } from "@/lib/master/server/common";
import { autoFillRoutes, saveRoute } from "@/lib/routes/server";
import type { FormState } from "@/lib/validation/auth";
import { routeSchema } from "@/lib/validation/period";
import { requireRole } from "@/lib/viewer";

const idSchema = z.coerce.number().int().positive();

async function requireEditablePeriod(tx: Db, periodId: number) {
  const period = await getPeriod(tx, idSchema.parse(periodId));
  if (!period) throw new MasterError("Periode tidak ditemukan");
  if (isPeriodLocked(period.status)) throw new MasterError("Periode sudah ditutup; rute tidak bisa diubah.");
  return period;
}

export async function saveRouteAction(
  periodId: number,
  employeeId: number,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireRole("admin");
  const parsed = routeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  try {
    await db.$transaction(async (tx) => {
      await requireEditablePeriod(tx, periodId);
      await saveRoute(
        tx,
        {
          periodId,
          employeeId: idSchema.parse(employeeId),
          approver1Id: parsed.data.approver1_id,
          approver2Id: parsed.data.approver2_id,
        },
        user.id,
      );
    });
  } catch (err) {
    return toFormError(err, "saveRouteAction");
  }
  revalidatePath("/admin/routes");
  return { success: "Rute disimpan." };
}

export async function autoFillRoutesAction(periodId: number, overwrite: boolean): Promise<FormState> {
  const { user } = await requireRole("admin");
  try {
    const result = await db.$transaction(async (tx) => {
      await requireEditablePeriod(tx, periodId);
      return autoFillRoutes(tx, periodId, Boolean(overwrite), user.id);
    });
    revalidatePath("/admin/routes");
    const parts = [`${result.filled} rute diisi`];
    if (result.kept) parts.push(`${result.kept} rute lama dipertahankan`);
    if (result.noApprover) parts.push(`${result.noApprover} pegawai tanpa atasan (mis. direktur)`);
    return { success: `${parts.join(", ")}.` };
  } catch (err) {
    return toFormError(err, "autoFillRoutesAction");
  }
}
