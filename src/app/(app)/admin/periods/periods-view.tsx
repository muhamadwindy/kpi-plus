"use client";

import { CalendarPlus, CalendarRange, Pencil, Trash2 } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { FormField } from "@/components/form-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PERIOD_STATUS_LABEL, PERIOD_TRANSITIONS, type PeriodStatus } from "@/lib/domain/period";
import { formatDate } from "@/lib/format";
import { deletePeriodAction, savePeriodAction, setPeriodStatusAction } from "./actions";

export type PeriodRow = {
  id: number;
  year: number;
  name: string;
  openDate: string;
  closeDate: string;
  status: PeriodStatus;
  sheets: number;
};

const STATUS_VARIANT = { DRAFT: "muted", OPEN: "default", CLOSED: "warning" } as const;

type Pending =
  | { kind: "status"; row: PeriodRow; to: PeriodStatus; label: string }
  | { kind: "delete"; row: PeriodRow }
  | null;

export function PeriodsView({ rows }: { rows: PeriodRow[] }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PeriodRow | null>(null);
  const [pending, setPending] = useState<Pending>(null);

  function openForm(row: PeriodRow | null) {
    setEditing(row);
    setFormOpen(true);
  }

  return (
    <div className="grid gap-4">
      <div className="flex justify-end">
        <Button onClick={() => openForm(null)}>
          <CalendarPlus aria-hidden /> Buat periode
        </Button>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={CalendarRange}
          title="Belum ada periode"
          description="Buat periode penilaian pertama untuk mulai menyusun rute approval dan lembar KPI."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Tahun</TableHead>
              <TableHead>Nama</TableHead>
              <TableHead>Masa self assessment</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Lembar</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">Aksi</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="font-medium tabular-nums">{row.year}</TableCell>
                <TableCell>{row.name}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatDate(row.openDate)} – {formatDate(row.closeDate)}
                </TableCell>
                <TableCell>
                  <Badge variant={STATUS_VARIANT[row.status]}>{PERIOD_STATUS_LABEL[row.status]}</Badge>
                </TableCell>
                <TableCell className="text-right tabular-nums">{row.sheets}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    {PERIOD_TRANSITIONS[row.status].map((t) => (
                      <Button
                        key={t.to}
                        variant="outline"
                        size="sm"
                        onClick={() => setPending({ kind: "status", row, to: t.to, label: t.label })}
                      >
                        {t.label}
                      </Button>
                    ))}
                    {row.status !== "CLOSED" && (
                      <Button variant="ghost" size="sm" className="size-8 px-0" onClick={() => openForm(row)} aria-label={`Ubah ${row.name}`}>
                        <Pencil aria-hidden />
                      </Button>
                    )}
                    {row.status === "DRAFT" && row.sheets === 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="size-8 px-0 text-destructive hover:text-destructive"
                        onClick={() => setPending({ kind: "delete", row })}
                        aria-label={`Hapus ${row.name}`}
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Ubah periode" : "Buat periode"}</DialogTitle>
            <DialogDescription>Pegawai hanya bisa mengisi lembar di antara tanggal buka dan tutup.</DialogDescription>
          </DialogHeader>
          {formOpen && <PeriodForm key={editing?.id ?? "new"} row={editing} onDone={() => setFormOpen(false)} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title={pending?.kind === "delete" ? "Hapus periode?" : `${pending?.label ?? ""}?`}
        description={
          pending?.kind === "delete"
            ? `${pending.row.name} beserta rute approval-nya akan dihapus.`
            : pending?.to === "CLOSED"
              ? `Semua lembar ${pending.row.name} akan terkunci. Pegawai dan atasan tidak bisa mengubahnya lagi.`
              : `Pegawai dan atasan bisa kembali bekerja pada lembar ${pending?.row.name ?? ""}.`
        }
        confirmLabel={pending?.kind === "delete" ? "Hapus" : (pending?.label ?? "")}
        destructive={pending?.kind === "delete"}
        onConfirm={async () => {
          if (!pending) return {};
          return pending.kind === "delete"
            ? deletePeriodAction(pending.row.id)
            : setPeriodStatusAction(pending.row.id, pending.to);
        }}
      />
    </div>
  );
}

function PeriodForm({ row, onDone }: { row: PeriodRow | null; onDone: () => void }) {
  const [state, action, pending] = useActionState(savePeriodAction.bind(null, row?.id ?? null), {});
  const nextYear = new Date().getFullYear() + 1;
  const value = (name: string, fallback: string) => state.values?.[name] ?? fallback;

  useEffect(() => {
    if (state.success) {
      toast.success(state.success);
      onDone();
    }
  }, [state, onDone]);

  return (
    <form action={action} className="grid gap-4" key={JSON.stringify(state.values ?? {})}>
      <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
        <FormField
          name="year"
          label="Tahun"
          inputMode="numeric"
          required
          defaultValue={value("year", String(row?.year ?? nextYear))}
          errors={state.fieldErrors?.year}
        />
        <FormField
          name="name"
          label="Nama"
          required
          defaultValue={value("name", row?.name ?? `Penilaian KPI ${nextYear}`)}
          errors={state.fieldErrors?.name}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          name="open_date"
          label="Tanggal buka"
          type="date"
          required
          defaultValue={value("open_date", row?.openDate ?? `${nextYear}-01-15`)}
          errors={state.fieldErrors?.open_date}
        />
        <FormField
          name="close_date"
          label="Tanggal tutup"
          type="date"
          required
          defaultValue={value("close_date", row?.closeDate ?? `${nextYear}-12-31`)}
          errors={state.fieldErrors?.close_date}
        />
      </div>
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Batal
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Menyimpan…" : "Simpan"}
        </Button>
      </DialogFooter>
    </form>
  );
}
