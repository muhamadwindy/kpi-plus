import "server-only";
import { WorkflowError } from "@/lib/domain/workflow";
import { MasterError, PG_FOREIGN_KEY, PG_UNIQUE, pgErrorCode } from "@/lib/master/server/common";
import type { FormState } from "@/lib/validation/auth";

/** Ubah error menjadi pesan aman untuk user; detail error tak terduga hanya ke log server. */
export function toFormError(err: unknown, context: string): FormState {
  if (err instanceof MasterError) {
    return err.field ? { fieldErrors: { [err.field]: [err.message] } } : { error: err.message };
  }
  if (err instanceof WorkflowError) return { error: err.message };
  const code = pgErrorCode(err);
  if (code === PG_UNIQUE) return { error: "Data bentrok dengan data lain yang sudah ada." };
  if (code === PG_FOREIGN_KEY) return { error: "Data masih dipakai oleh data lain." };
  console.error(context, err);
  return { error: "Terjadi kesalahan. Coba lagi beberapa saat." };
}

/** Untuk error tanpa field: gabungkan pesan field ke satu kalimat. */
export function errorMessage(state: FormState) {
  return state.error ?? Object.values(state.fieldErrors ?? {}).flat()[0] ?? "Terjadi kesalahan.";
}
