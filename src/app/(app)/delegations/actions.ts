"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { toFormError } from "@/lib/action-errors";
import { db } from "@/lib/db";
import { isRouteApprover } from "@/lib/db/queries/viewer";
import { createDelegation, deleteDelegation } from "@/lib/delegations/server";
import type { FormState } from "@/lib/validation/auth";
import { delegationSchema } from "@/lib/validation/period";
import { getViewer, requireRole } from "@/lib/viewer";

export type DelegationFormState = FormState & { values?: Record<string, string> };

export async function createDelegationAction(_prev: DelegationFormState, formData: FormData): Promise<DelegationFormState> {
  const { user, employee, roles } = await requireRole("admin", "approver");
  const values = Object.fromEntries(formData) as Record<string, string>;

  // Atasan hanya bisa mendelegasikan miliknya sendiri; admin bisa memilih atasan mana pun.
  if (!roles.isAdmin) {
    if (!employee || !(await isRouteApprover(employee.id))) return { error: "Hanya atasan pada rute approval yang bisa mendelegasikan." };
    values.approver_id = String(employee.id);
  }

  const parsed = delegationSchema.safeParse(values);
  if (!parsed.success) return { values, fieldErrors: z.flattenError(parsed.error).fieldErrors };

  try {
    await db.$transaction((tx) =>
      createDelegation(
        tx,
        {
          approverId: parsed.data.approver_id,
          delegateId: parsed.data.delegate_id,
          startDate: parsed.data.start_date,
          endDate: parsed.data.end_date,
        },
        user.id,
      ),
    );
  } catch (err) {
    return { values, ...toFormError(err, "createDelegationAction") };
  }
  revalidatePath("/delegations");
  return { success: "Delegasi dibuat." };
}

export async function deleteDelegationAction(id: number): Promise<FormState> {
  const { user, employee, roles } = await getViewer();
  if (!roles.isAdmin && !employee) return { error: "Tidak diizinkan." };
  try {
    const delegationId = z.coerce.number().int().positive().parse(id);
    await db.$transaction((tx) =>
      deleteDelegation(tx, delegationId, user.id, roles.isAdmin ? undefined : employee!.id),
    );
  } catch (err) {
    return toFormError(err, "deleteDelegationAction");
  }
  revalidatePath("/delegations");
  return { success: "Delegasi dibatalkan." };
}
