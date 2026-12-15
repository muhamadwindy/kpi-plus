// State machine lembar KPI: satu-satunya tempat aturan transisi status.
import type { SheetStatus } from "@/lib/db/schema/enums";

export type { SheetStatus };

export type WorkflowAction =
  | "GENERATE"
  | "BLAST"
  | "SUBMIT"
  | "APPROVE"
  | "REJECT"
  | "ROLLBACK";

export type SheetContext = { hasApprover2: boolean };

export class WorkflowError extends Error {}

/** Status lembar yang masih bisa diisi pegawai. */
export const EDITABLE_BY_EMPLOYEE: readonly SheetStatus[] = ["SELF_ASSESSMENT", "REJECTED"];
export const AWAITING_APPROVAL: readonly SheetStatus[] = ["APPROVAL_1", "APPROVAL_2"];

/**
 * Status berikutnya untuk aksi tertentu, atau WorkflowError jika tidak diizinkan.
 * `from = null` berarti lembar belum ada (generate pertama).
 */
export function nextStatus(from: SheetStatus | null, action: WorkflowAction, ctx: SheetContext): SheetStatus {
  switch (action) {
    case "GENERATE":
      // Generate ulang hanya selama lembar masih di tahap preview admin.
      if (from === null || from === "PREVIEW") return "PREVIEW";
      break;
    case "BLAST":
      if (from === "PREVIEW") return "SELF_ASSESSMENT";
      break;
    case "SUBMIT":
      if (from !== null && EDITABLE_BY_EMPLOYEE.includes(from)) return "APPROVAL_1";
      break;
    case "APPROVE":
      if (from === "APPROVAL_1") return ctx.hasApprover2 ? "APPROVAL_2" : "DONE";
      if (from === "APPROVAL_2") return "DONE";
      break;
    case "REJECT":
      if (from !== null && AWAITING_APPROVAL.includes(from)) return "REJECTED";
      break;
    case "ROLLBACK":
      if (from !== null) {
        const previous = previousStatus(from, ctx);
        if (previous) return previous;
      }
      break;
  }
  throw new WorkflowError(`Aksi ${ACTION_LABEL[action].toLowerCase()} tidak bisa dilakukan pada status ${STATUS_LABEL[from ?? "DRAFT"]}.`);
}

/** Satu langkah mundur untuk aksi admin "mundurkan workflow". */
export function previousStatus(from: SheetStatus, ctx: SheetContext): SheetStatus | null {
  switch (from) {
    case "SELF_ASSESSMENT":
      return "PREVIEW";
    case "APPROVAL_1":
    case "REJECTED":
      return "SELF_ASSESSMENT";
    case "APPROVAL_2":
      return "APPROVAL_1";
    case "DONE":
      return ctx.hasApprover2 ? "APPROVAL_2" : "APPROVAL_1";
    default:
      return null;
  }
}

export function canPerform(from: SheetStatus | null, action: WorkflowAction, ctx: SheetContext) {
  try {
    nextStatus(from, action, ctx);
    return true;
  } catch {
    return false;
  }
}

export const STATUS_LABEL: Record<SheetStatus, string> = {
  DRAFT: "Draf",
  PREVIEW: "Preview admin",
  SELF_ASSESSMENT: "Self assessment",
  APPROVAL_1: "Menunggu atasan 1",
  APPROVAL_2: "Menunggu atasan 2",
  REJECTED: "Dikembalikan",
  DONE: "Selesai",
};

export const ACTION_LABEL: Record<WorkflowAction | "CHANGE_APPROVER" | "RESET" | "UNDO_RESET", string> = {
  GENERATE: "Generate",
  BLAST: "Blast",
  SUBMIT: "Submit",
  APPROVE: "Setujui",
  REJECT: "Tolak",
  ROLLBACK: "Mundurkan",
  CHANGE_APPROVER: "Ganti atasan",
  RESET: "Reset isian",
  UNDO_RESET: "Batalkan reset",
};
