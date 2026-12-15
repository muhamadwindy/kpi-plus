import type { ItemSource } from "@/lib/db/enums";

// Aturan bobot lembar KPI. Pegawai boleh membagi ulang bobot (item master maupun custom),
// tetapi nama, target, dan polaritas item master tetap terkunci.
export const WEIGHT_RULES = {
  minItem: 5,
  maxItem: 40,
  maxCustomTotal: 30,
  total: 100,
} as const;

export type WeightedItem = { source: ItemSource; weight: number };

export type WeightCheck = {
  total: number;
  customTotal: number;
  /** Index item → pesan, untuk item yang bobotnya di luar batas. */
  itemErrors: Map<number, string>;
  customError: string | null;
  totalError: string | null;
  /** Pesan untuk lembar secara keseluruhan (customError dan totalError yang ada). */
  errors: string[];
  /** Aturan per item dan total custom terpenuhi: boleh disimpan sementara walau total belum 100. */
  canSave: boolean;
  /** Semua aturan terpenuhi, termasuk total tepat 100: boleh submit. */
  ok: boolean;
};

// Bobot berdesimal 2 digit; bulatkan agar 33.33 + 33.33 + 33.34 tetap tepat 100.
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Satu-satunya validasi bobot: dipakai indikator di form dan oleh server action (simpan & submit). */
export function checkWeights(items: WeightedItem[]): WeightCheck {
  const { minItem, maxItem, maxCustomTotal, total: required } = WEIGHT_RULES;
  const itemErrors = new Map<number, string>();
  items.forEach((item, i) => {
    if (!Number.isFinite(item.weight)) itemErrors.set(i, "Bobot harus berupa angka");
    else if (item.weight < minItem || item.weight > maxItem) {
      itemErrors.set(i, `Bobot harus ${minItem}–${maxItem}`);
    }
  });

  const total = round2(items.reduce((sum, i) => sum + (Number.isFinite(i.weight) ? i.weight : 0), 0));
  const customTotal = round2(
    items.filter((i) => i.source === "CUSTOM").reduce((sum, i) => sum + (Number.isFinite(i.weight) ? i.weight : 0), 0),
  );

  const customError = customTotal > maxCustomTotal ? `Total bobot item custom ${customTotal}, maksimal ${maxCustomTotal}` : null;
  const totalError = total !== required ? `Total bobot ${total}, harus tepat ${required}` : null;
  const errors = [customError, totalError].filter((e): e is string => e !== null);
  const canSave = itemErrors.size === 0 && customError === null;

  return { total, customTotal, itemErrors, customError, totalError, errors, canSave, ok: canSave && totalError === null };
}
