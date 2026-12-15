"use client";

import { useState } from "react";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

type Props = { value: number; options: { value: string; label: string }[]; onChange: (id: number) => void };

/** Periode dipilih di state browser: URL tetap bersih, tanpa query string maupun cookie. */
export function PeriodSelect({ value, options, onChange }: Props) {
  return (
    <div className="grid w-full gap-2 sm:w-64">
      <Label htmlFor="period">Periode</Label>
      <NativeSelect id="period" value={String(value)} onChange={(e) => onChange(Number(e.target.value))}>
        {options.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}

/**
 * Server mengirim data semua periode sekaligus; komponen ini memilih satu.
 * State bertahan saat router.refresh/revalidatePath, jadi pilihan tidak lompat balik.
 */
export function usePeriodChoice<T extends { period: { id: number } }>(entries: T[], initialId: number) {
  const [id, setId] = useState(initialId);
  const entry = entries.find((e) => e.period.id === id) ?? entries.find((e) => e.period.id === initialId) ?? entries[0];
  return [entry, setId] as const;
}
