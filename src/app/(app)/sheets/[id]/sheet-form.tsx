"use client";

import { FileText, Lock, Paperclip, Plus, RotateCcw, Save, Send, Trash2, Undo2, Upload } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { GradeBadge } from "@/components/grade-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { Perspective, Polarity } from "@/lib/db/enums";
import { scoreItem, sheetScore } from "@/lib/domain/scoring";
import { checkWeights, WEIGHT_RULES } from "@/lib/domain/weights";
import { PERSPECTIVE_LABEL, POLARITY_LABEL } from "@/lib/master/entities";
import type { SheetDetail } from "@/lib/sheets/queries";
import { cn } from "@/lib/utils";
import type { SheetItemInput } from "@/lib/validation/sheet";
import {
  removeEvidenceAction,
  resetSheetAction,
  saveSheetAction,
  submitSheetAction,
  undoResetAction,
  uploadEvidenceAction,
} from "../actions";

// Baris form: angka disimpan sebagai string apa adanya selama diketik, baru diparse saat dihitung/dikirim.
type Row = {
  key: string;
  id: number | null;
  source: "MASTER" | "CUSTOM";
  name: string;
  perspective: Perspective | "";
  unit: string;
  polarity: Polarity | "";
  weight: string;
  target: string;
  actual: string;
  hasEvidence: boolean;
  reviewerNote: string | null;
};

const toText = (n: number | null) => (n === null ? "" : String(n));
const parse = (s: string) => (s.trim() === "" ? null : Number(s.trim().replace(",", ".")));
const fmt = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 2 });

function toRows(items: SheetDetail["items"]): Row[] {
  return items.map((i) => ({
    key: `item-${i.id}`,
    id: i.id,
    source: i.source,
    name: i.name,
    perspective: i.perspective,
    unit: i.unit,
    polarity: i.polarity,
    weight: toText(i.weight),
    target: toText(i.target),
    actual: toText(i.actual),
    hasEvidence: i.hasEvidence,
    reviewerNote: i.reviewerNote,
  }));
}

function toInput(rows: Row[]): SheetItemInput[] {
  // Nilai dikirim sebagai string; skema Zod di server yang memparse dan memvalidasi.
  return rows.map((r) =>
    r.source === "MASTER"
      ? ({ id: r.id!, source: "MASTER", weight: r.weight, actual: r.actual } as unknown as SheetItemInput)
      : ({
          id: r.id,
          source: "CUSTOM",
          name: r.name,
          perspective: r.perspective,
          unit: r.unit,
          polarity: r.polarity,
          weight: r.weight,
          target: r.target,
          actual: r.actual,
        } as unknown as SheetItemInput),
  );
}

/** Skor sementara per baris: null bila angka belum lengkap. */
function rowScore(r: Row) {
  const target = parse(r.target);
  const weight = parse(r.weight);
  const actual = parse(r.actual);
  if (!r.polarity || target === null || weight === null || !Number.isFinite(target) || !Number.isFinite(weight)) return null;
  if (actual !== null && !Number.isFinite(actual)) return null;
  return { polarity: r.polarity, target, weight, actual };
}

type Dialog = "submit" | "reset" | "undo" | null;

export function SheetForm({ sheet, editable }: { sheet: SheetDetail; editable: boolean }) {
  const [rows, setRows] = useState<Row[]>(() => toRows(sheet.items));
  const [dirty, setDirty] = useState(false);
  const [itemErrors, setItemErrors] = useState<Record<number, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [saving, startSaving] = useTransition();
  const counter = useRef(0);

  const weights = checkWeights(rows.map((r) => ({ source: r.source, weight: parse(r.weight) ?? Number.NaN })));
  const scorable = rows.map(rowScore);
  const liveScore = scorable.every((s) => s !== null) ? sheetScore(scorable as NonNullable<(typeof scorable)[number]>[]) : null;
  const emptyActual = rows.filter((r) => r.actual.trim() === "").length;

  function update(key: string, patch: Partial<Row>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setDirty(true);
  }

  function addCustom() {
    counter.current += 1;
    setRows((prev) => [
      ...prev,
      {
        key: `new-${counter.current}`,
        id: null,
        source: "CUSTOM",
        name: "",
        perspective: "",
        unit: "",
        polarity: "HIGHER_BETTER",
        weight: String(WEIGHT_RULES.minItem),
        target: "",
        actual: "",
        hasEvidence: false,
        reviewerNote: null,
      },
    ]);
    setDirty(true);
  }

  function removeRow(key: string) {
    setRows((prev) => prev.filter((r) => r.key !== key));
    setDirty(true);
  }

  async function save() {
    const result = await saveSheetAction(sheet.id, toInput(rows));
    setItemErrors(result.itemErrors ?? {});
    setFormError(result.error ?? null);
    if (!result.error) setDirty(false);
    return result;
  }

  function onSave() {
    startSaving(async () => {
      const result = await save();
      if (result.success) toast.success(result.success);
    });
  }

  // Submit dari dialog: simpan perubahan yang belum tersimpan dulu, baru kirim.
  async function onSubmit() {
    if (dirty) {
      const saved = await save();
      if (saved.error) return { error: saved.error };
    }
    return submitSheetAction(sheet.id);
  }

  return (
    <div className="grid gap-4">
      {!editable && (
        <p className="flex items-center gap-2 rounded-lg border bg-muted px-4 py-3 text-sm">
          <Lock className="size-4 shrink-0" aria-hidden />
          {sheet.period.status === "CLOSED"
            ? "Periode sudah ditutup. Lembar hanya bisa dilihat."
            : "Lembar sedang diperiksa atasan atau sudah selesai. Isian tidak bisa diubah."}
        </p>
      )}

      {rows.map((row, index) => (
        <ItemCard
          key={row.key}
          row={row}
          index={index}
          sheetId={sheet.id}
          editable={editable}
          dirty={dirty}
          error={itemErrors[index] ?? weights.itemErrors.get(index) ?? null}
          onChange={(patch) => update(row.key, patch)}
          onRemove={() => removeRow(row.key)}
        />
      ))}

      {editable && (
        <Button variant="outline" className="justify-self-start" onClick={addCustom} disabled={rows.length >= 30}>
          <Plus aria-hidden /> Tambah indikator custom
        </Button>
      )}

      {/* Ringkasan menempel di bawah: total bobot real-time, skor sementara, dan tombol aksi. */}
      <div className="sticky bottom-0 z-20 -mx-4 -mb-4 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:-mx-6 md:-mb-6">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 md:px-6">
          <div aria-live="polite" className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
            <span>
              Total bobot{" "}
              <strong className={cn("tabular-nums", weights.total === WEIGHT_RULES.total ? "text-primary" : "text-destructive")}>
                {fmt(weights.total)}/{WEIGHT_RULES.total}
              </strong>
            </span>
            <span className={cn("text-muted-foreground", weights.customError && "font-medium text-destructive")}>
              Custom {fmt(weights.customTotal)}/{WEIGHT_RULES.maxCustomTotal}
            </span>
            <span className="flex items-center gap-2">
              Skor {liveScore === null ? <span className="text-muted-foreground">belum lengkap</span> : <GradeBadge score={liveScore} showScore />}
            </span>
          </div>
          {editable && (
            <div className="flex flex-wrap gap-2 sm:ml-auto">
              {sheet.canUndo && !dirty ? (
                <Button variant="ghost" onClick={() => setDialog("undo")}>
                  <Undo2 aria-hidden /> Batalkan reset
                </Button>
              ) : (
                <Button variant="ghost" onClick={() => setDialog("reset")}>
                  <RotateCcw aria-hidden /> Reset
                </Button>
              )}
              <Button variant="outline" onClick={onSave} disabled={saving || !dirty}>
                <Save aria-hidden /> {saving ? "Menyimpan…" : "Simpan"}
              </Button>
              <Button onClick={() => setDialog("submit")} disabled={saving}>
                <Send aria-hidden /> Submit
              </Button>
            </div>
          )}
        </div>
        {formError && (
          <p role="alert" className="px-4 pb-3 text-sm text-destructive md:px-6">
            {formError}
          </p>
        )}
      </div>

      <ConfirmDialog
        open={dialog === "submit"}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Kirim lembar ke atasan?"
        description={
          !weights.ok ? (
            <span className="text-destructive">{[...weights.itemErrors.values()][0] ?? weights.errors[0]}. Perbaiki bobot dulu.</span>
          ) : emptyActual ? (
            <span className="text-destructive">Masih ada {emptyActual} realisasi yang kosong.</span>
          ) : (
            <>
              Lembar dikirim ke <strong>{sheet.approver1 ?? "atasan 1"}</strong> dan tidak bisa diubah sampai diperiksa.
              Atasan mendapat notifikasi.{dirty && " Perubahan yang belum disimpan akan disimpan dulu."}
            </>
          )
        }
        confirmLabel="Submit"
        onConfirm={onSubmit}
      />
      <ConfirmDialog
        open={dialog === "reset"}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Reset isian lembar?"
        description="Semua realisasi dan bukti dikosongkan, indikator custom dihapus, dan bobot kembali ke bawaan posisi. Anda masih bisa membatalkan reset selama belum ada perubahan lain."
        confirmLabel="Reset"
        destructive
        onConfirm={() => resetSheetAction(sheet.id)}
      />
      <ConfirmDialog
        open={dialog === "undo"}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Batalkan reset?"
        description="Isian, indikator custom, dan bukti sebelum reset dikembalikan."
        confirmLabel="Kembalikan isian"
        onConfirm={() => undoResetAction(sheet.id)}
      />
    </div>
  );
}

type CardProps = {
  row: Row;
  index: number;
  sheetId: number;
  editable: boolean;
  dirty: boolean;
  error: string | null;
  onChange: (patch: Partial<Row>) => void;
  onRemove: () => void;
};

function ItemCard({ row, index, sheetId, editable, dirty, error, onChange, onRemove }: CardProps) {
  const isCustom = row.source === "CUSTOM";
  const id = (field: string) => `item-${row.key}-${field}`;
  const scorable = rowScore(row);
  const result = scorable && scorable.actual !== null ? scoreItem(scorable) : null;

  return (
    <article
      aria-labelledby={id("title")}
      className={cn("grid gap-4 rounded-xl border bg-card p-4", error && "border-destructive/60")}
    >
      <header className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">
            {index + 1}. {row.perspective ? PERSPECTIVE_LABEL[row.perspective] : "Perspektif belum dipilih"}
            {row.polarity && ` · ${POLARITY_LABEL[row.polarity]}`}
          </p>
          <h3 id={id("title")} className="font-medium">
            {row.name || <span className="text-muted-foreground">Indikator custom baru</span>}
          </h3>
        </div>
        <Badge variant={isCustom ? "warning" : "muted"}>{isCustom ? "Custom" : "Master"}</Badge>
        {isCustom && editable && (
          <Button variant="ghost" size="sm" className="size-8 px-0" onClick={onRemove} aria-label={`Hapus ${row.name || "indikator custom"}`}>
            <Trash2 aria-hidden />
          </Button>
        )}
      </header>

      {isCustom && editable && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor={id("name")}>Nama indikator</Label>
            <Input id={id("name")} value={row.name} maxLength={200} onChange={(e) => onChange({ name: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={id("perspective")}>Perspektif</Label>
            <NativeSelect
              id={id("perspective")}
              value={row.perspective}
              onChange={(e) => onChange({ perspective: e.target.value as Perspective })}
            >
              <option value="" disabled>
                Pilih…
              </option>
              {Object.entries(PERSPECTIVE_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={id("polarity")}>Polaritas</Label>
            <NativeSelect id={id("polarity")} value={row.polarity} onChange={(e) => onChange({ polarity: e.target.value as Polarity })}>
              {Object.entries(POLARITY_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        <NumberField
          id={id("target")}
          label="Target"
          value={row.target}
          suffix={isCustom && editable ? undefined : row.unit}
          readOnly={!isCustom || !editable}
          onChange={(target) => onChange({ target })}
        />
        {isCustom && editable && (
          <div className="grid gap-1.5">
            <Label htmlFor={id("unit")}>Satuan</Label>
            <Input id={id("unit")} value={row.unit} maxLength={30} placeholder="%, Rp juta, kegiatan" onChange={(e) => onChange({ unit: e.target.value })} />
          </div>
        )}
        <NumberField
          id={id("weight")}
          label={`Bobot (${WEIGHT_RULES.minItem}–${WEIGHT_RULES.maxItem})`}
          value={row.weight}
          readOnly={!editable}
          invalid={Boolean(error)}
          onChange={(weight) => onChange({ weight })}
        />
        <NumberField
          id={id("actual")}
          label="Realisasi"
          value={row.actual}
          suffix={row.unit}
          readOnly={!editable}
          placeholder="Belum diisi"
          onChange={(actual) => onChange({ actual })}
        />
        <div className="grid content-start gap-1.5">
          <span className="text-sm font-medium">Capaian · skor</span>
          <p className="flex h-9 items-center text-sm tabular-nums">
            {result && result.achievement !== null ? (
              <>
                {fmt(result.achievement)}% · <strong className="ml-1">{fmt(result.score!)}</strong>
              </>
            ) : (
              <span className="text-muted-foreground">—</span>
            )}
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {row.reviewerNote && (
        <p className="rounded-md bg-highlight/15 px-3 py-2 text-sm">
          <span className="font-medium">Catatan atasan:</span> {row.reviewerNote}
        </p>
      )}

      <Evidence row={row} sheetId={sheetId} editable={editable} dirty={dirty} />
    </article>
  );
}

function NumberField(props: {
  id: string;
  label: string;
  value: string;
  suffix?: string;
  readOnly?: boolean;
  invalid?: boolean;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  const { id, label, value, suffix, readOnly, invalid, placeholder, onChange } = props;
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {readOnly ? (
        <p id={id} className="flex h-9 items-center text-sm tabular-nums">
          {value === "" ? <span className="text-muted-foreground">—</span> : `${fmt(Number(value))}${suffix ? ` ${suffix}` : ""}`}
        </p>
      ) : (
        <div className="flex items-center gap-2">
          <Input
            id={id}
            inputMode="decimal"
            autoComplete="off"
            value={value}
            placeholder={placeholder}
            aria-invalid={invalid || undefined}
            className="tabular-nums"
            onChange={(e) => onChange(e.target.value)}
          />
          {suffix && <span className="shrink-0 text-xs text-muted-foreground">{suffix}</span>}
        </div>
      )}
    </div>
  );
}

function Evidence({ row, sheetId, editable, dirty }: { row: Row; sheetId: number; editable: boolean; dirty: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [confirmRemove, setConfirmRemove] = useState(false);

  // Bukti menempel pada item yang sudah tersimpan; simpan dulu supaya isian lain tidak hilang saat halaman dimuat ulang.
  const blocked = row.id === null || dirty;

  function upload(file: File) {
    const data = new FormData();
    data.set("file", file);
    startTransition(async () => {
      const result = await uploadEvidenceAction(sheetId, row.id!, data);
      if (result.error) toast.error(result.error);
      else if (result.success) toast.success(result.success);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-t pt-3 text-sm">
      <Paperclip className="size-4 text-muted-foreground" aria-hidden />
      {row.hasEvidence && row.id !== null ? (
        <a
          href={`/api/evidence/${row.id}`}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-1 font-medium text-primary underline-offset-2 hover:underline"
        >
          <FileText className="size-4" aria-hidden /> Lihat bukti dukung
        </a>
      ) : (
        <span className="text-muted-foreground">Belum ada bukti dukung</span>
      )}

      {editable && (
        <div className="ml-auto flex items-center gap-2">
          {blocked && <span className="text-xs text-muted-foreground">Simpan lembar dulu untuk mengunggah</span>}
          <input
            ref={input}
            type="file"
            accept="application/pdf,image/png,image/jpeg,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) upload(file);
            }}
          />
          <Button variant="outline" size="sm" disabled={blocked || pending} onClick={() => input.current?.click()}>
            <Upload aria-hidden /> {pending ? "Mengunggah…" : row.hasEvidence ? "Ganti" : "Unggah"}
          </Button>
          {row.hasEvidence && (
            <Button variant="ghost" size="sm" disabled={blocked || pending} onClick={() => setConfirmRemove(true)}>
              Hapus
            </Button>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title="Hapus bukti dukung?"
        description={`File bukti untuk "${row.name}" dihapus permanen.`}
        confirmLabel="Hapus"
        destructive
        onConfirm={() => removeEvidenceAction(sheetId, row.id!)}
      />
    </div>
  );
}
