"use client";

import { usePathname, useRouter } from "next/navigation";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

type Props = { value: number; options: { value: string; label: string }[] };

/** Pilih periode lewat query string ?period=, supaya bisa di-bookmark dan dibagikan. */
export function PeriodSelect({ value, options }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <div className="grid w-full gap-2 sm:w-64">
      <Label htmlFor="period">Periode</Label>
      <NativeSelect id="period" value={String(value)} onChange={(e) => router.push(`${pathname}?period=${e.target.value}`)}>
        {options.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
