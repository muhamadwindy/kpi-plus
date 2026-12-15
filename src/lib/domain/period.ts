export type PeriodStatus = "DRAFT" | "OPEN" | "CLOSED";

/** Transisi status periode yang diizinkan, beserta label tombolnya. */
export const PERIOD_TRANSITIONS: Record<PeriodStatus, { to: PeriodStatus; label: string }[]> = {
  DRAFT: [{ to: "OPEN", label: "Buka periode" }],
  OPEN: [{ to: "CLOSED", label: "Tutup periode" }],
  // Hanya admin yang bisa membuka kembali periode yang sudah ditutup.
  CLOSED: [{ to: "OPEN", label: "Buka kembali" }],
};

export function canTransitionPeriod(from: PeriodStatus, to: PeriodStatus) {
  return PERIOD_TRANSITIONS[from].some((t) => t.to === to);
}

/** Lembar dan rute periode tertutup tidak boleh diubah. */
export const isPeriodLocked = (status: PeriodStatus) => status === "CLOSED";

export const PERIOD_STATUS_LABEL: Record<PeriodStatus, string> = {
  DRAFT: "Draf",
  OPEN: "Berjalan",
  CLOSED: "Ditutup",
};
