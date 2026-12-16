"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";

// Warna grafik dari token tema (CSS variable), jadi otomatis ikut mode terang/gelap.
const AXIS = { fontSize: 12, fill: "var(--muted-foreground)" };
const GRID = "var(--border)";

type Datum = { label: string; value: number | null; color?: string; hint?: string };

type TipProps = Pick<TooltipContentProps<ValueType, NameType>, "active" | "payload"> & { format: (v: number) => string };

function ChartTooltip({ active, payload, format }: TipProps) {
  const d = payload?.[0]?.payload as Datum | undefined;
  if (!active || !d || d.value === null) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
      <p className="font-medium">{d.label}</p>
      <p className="tabular-nums text-muted-foreground">
        {format(d.value)}
        {d.hint && ` · ${d.hint}`}
      </p>
    </div>
  );
}

type BarProps = {
  data: Datum[];
  /** Tampilkan nilai sebagai persen. Bukan fungsi format, karena fungsi tidak bisa dikirim dari Server Component. */
  percent?: boolean;
  /** Garis acuan, misalnya target 100%. */
  reference?: number;
  domain?: [number, number];
  /** Tinggi per baris untuk bar horizontal. */
  rowHeight?: number;
  label: string;
};

/** Bar horizontal: kategori di sumbu Y supaya nama panjang (unit, indikator) tetap terbaca. */
export function HorizontalBars({ data, percent, reference, domain, rowHeight = 36, label }: BarProps) {
  const format = percent ? (v: number) => `${v.toFixed(1)}%` : (v: number) => v.toFixed(2);
  return (
    <div role="img" aria-label={label} style={{ height: Math.max(120, data.length * rowHeight + 40) }}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 4 }} barCategoryGap={8}>
          <CartesianGrid horizontal={false} stroke={GRID} />
          <XAxis type="number" domain={domain ?? [0, "auto"]} tick={AXIS} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="label" width={170} tick={AXIS} axisLine={false} tickLine={false} interval={0} />
          <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={(p) => <ChartTooltip {...p} format={format} />} />
          {reference !== undefined && <ReferenceLine x={reference} stroke="var(--muted-foreground)" strokeDasharray="4 4" />}
          <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={20} fill="var(--primary)">
            {data.map((d) => (
              <Cell key={d.label} fill={d.color ?? "var(--primary)"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Kolom vertikal untuk sedikit kategori berurutan (predikat). */
export function ColumnBars({ data, label, unit }: Pick<BarProps, "data" | "label"> & { unit?: string }) {
  const format = (v: number) => (unit ? `${v} ${unit}` : String(v));
  return (
    <div role="img" aria-label={label} className="h-56">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: -16 }} barCategoryGap="25%">
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} interval={0} />
          <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={(p) => <ChartTooltip {...p} format={format} />} />
          <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={48}>
            {data.map((d) => (
              <Cell key={d.label} fill={d.color ?? "var(--primary)"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Tren skor antar periode. */
export function TrendLine({ data, label, reference }: { data: Datum[]; label: string; reference?: number }) {
  const values = data.flatMap((d) => (d.value === null ? [] : [d.value]));
  const min = Math.floor(Math.min(80, ...values) / 10) * 10;
  const max = Math.ceil(Math.max(120, ...values) / 10) * 10;
  return (
    <div role="img" aria-label={label} className="h-56">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 12, right: 24, bottom: 4, left: -16 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} padding={{ left: 24, right: 24 }} />
          <YAxis domain={[min, max]} tick={AXIS} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ stroke: "var(--border)" }} content={(p) => <ChartTooltip {...p} format={(v) => v.toFixed(2)} />} />
          {reference !== undefined && <ReferenceLine y={reference} stroke="var(--muted-foreground)" strokeDasharray="4 4" />}
          <Line
            dataKey="value"
            stroke="var(--primary)"
            strokeWidth={2}
            dot={{ r: 5, fill: "var(--primary)", stroke: "var(--card)", strokeWidth: 2 }}
            activeDot={{ r: 6 }}
            connectNulls
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
