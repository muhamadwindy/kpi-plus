"use client";

import { Lock, Pencil, Search, SearchX, Users, Wand2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { SelectField } from "@/components/select-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { isPeriodLocked, type PeriodStatus } from "@/lib/domain/period";
import type { RouteRow } from "@/lib/routes/server";
import { autoFillRoutesAction, saveRouteAction } from "./actions";

type Option = { value: string; label: string };
type Props = {
  period: { id: number; name: string; status: PeriodStatus };
  periods: Option[];
  rows: RouteRow[];
  approvers: Option[];
};

export function RoutesView({ period, periods, rows, approvers }: Props) {
  const router = useRouter();
  const locked = isPeriodLocked(period.status);
  const [query, setQuery] = useState("");
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [editing, setEditing] = useState<RouteRow | null>(null);
  const [autoOpen, setAutoOpen] = useState(false);
  const missing = rows.filter((r) => r.routeId === null).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (!onlyMissing || r.routeId === null) &&
        (!q || [r.nip, r.name, r.position, r.unit, r.approver1Name, r.approver2Name].some((v) => v?.toLowerCase().includes(q))),
    );
  }, [rows, query, onlyMissing]);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid w-full gap-2 sm:w-64">
          <Label htmlFor="period">Periode</Label>
          <NativeSelect id="period" value={String(period.id)} onChange={(e) => router.push(`/admin/routes?period=${e.target.value}`)}>
            {periods.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="relative w-full sm:w-64">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari pegawai atau atasan…"
            aria-label="Cari pegawai atau atasan"
            className="pl-8"
          />
        </div>
        <label className="flex h-9 items-center gap-2 text-sm">
          <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} className="size-4 accent-[var(--primary)]" />
          Hanya yang belum ada rute ({missing})
        </label>
        {!locked && (
          <Button className="sm:ml-auto" onClick={() => setAutoOpen(true)}>
            <Wand2 aria-hidden /> Isi otomatis
          </Button>
        )}
      </div>

      {locked ? (
        <p className="flex items-center gap-2 rounded-lg border bg-muted px-4 py-3 text-sm">
          <Lock className="size-4 shrink-0" aria-hidden /> {period.name} sudah ditutup. Rute hanya bisa dilihat.
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Perubahan rute berlaku untuk lembar yang di-generate setelahnya. Lembar yang sudah berjalan diubah lewat menu ganti workflow.
        </p>
      )}

      {rows.length === 0 ? (
        <EmptyState icon={Users} title="Belum ada pegawai aktif" description="Tambahkan pegawai beserta posisinya di Data Master." />
      ) : filtered.length === 0 ? (
        <EmptyState icon={SearchX} title="Tidak ada yang cocok" description="Ubah kata kunci atau matikan filter." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Pegawai</TableHead>
              <TableHead>Atasan 1</TableHead>
              <TableHead>Atasan 2</TableHead>
              {!locked && (
                <TableHead className="w-12">
                  <span className="sr-only">Aksi</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((row) => (
              <TableRow key={row.employeeId}>
                <TableCell>
                  <div className="font-medium">{row.name}</div>
                  <div className="text-xs text-muted-foreground">
                    <span className="font-mono">{row.nip}</span> · {row.position}
                  </div>
                </TableCell>
                <TableCell>
                  {row.routeId === null ? <Badge variant="warning">Belum diatur</Badge> : (row.approver1Name ?? <span className="text-muted-foreground">—</span>)}
                </TableCell>
                <TableCell>{row.approver2Name ?? <span className="text-muted-foreground">—</span>}</TableCell>
                {!locked && (
                  <TableCell>
                    <Button variant="ghost" size="sm" className="size-8 px-0" onClick={() => setEditing(row)} aria-label={`Ubah rute ${row.name}`}>
                      <Pencil aria-hidden />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rute {editing?.name}</DialogTitle>
            <DialogDescription>Kosongkan atasan 2 jika lembar cukup disetujui satu atasan.</DialogDescription>
          </DialogHeader>
          {editing && (
            <RouteForm
              key={editing.employeeId}
              periodId={period.id}
              row={editing}
              approvers={approvers.filter((a) => a.value !== String(editing.employeeId))}
              onDone={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <AutoFillDialog open={autoOpen} onOpenChange={setAutoOpen} periodId={period.id} />
    </div>
  );
}

function RouteForm({ periodId, row, approvers, onDone }: { periodId: number; row: RouteRow; approvers: Option[]; onDone: () => void }) {
  const [state, action, pending] = useActionState(saveRouteAction.bind(null, periodId, row.employeeId), {});
  useEffect(() => {
    if (state.success) {
      toast.success(state.success);
      onDone();
    }
  }, [state, onDone]);

  return (
    <form action={action} className="grid gap-4">
      <SelectField
        name="approver1_id"
        label="Atasan 1"
        options={approvers}
        emptyLabel="Tidak ada"
        defaultValue={row.approver1Id ? String(row.approver1Id) : ""}
        errors={state.fieldErrors?.approver1_id}
      />
      <SelectField
        name="approver2_id"
        label="Atasan 2"
        options={approvers}
        emptyLabel="Tidak ada"
        defaultValue={row.approver2Id ? String(row.approver2Id) : ""}
        errors={state.fieldErrors?.approver2_id}
      />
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

function AutoFillDialog({ open, onOpenChange, periodId }: { open: boolean; onOpenChange: (o: boolean) => void; periodId: number }) {
  const [overwrite, setOverwrite] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run() {
    startTransition(async () => {
      const result = await autoFillRoutesAction(periodId, overwrite);
      if (result.error) return setError(result.error);
      toast.success(result.success);
      setError(null);
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Isi rute otomatis</DialogTitle>
          <DialogDescription>
            Atasan 1 adalah pimpinan unit terdekat di atas pegawai, atasan 2 pimpinan satu tingkat di atasnya. Jabatan yang kosong
            dilewati.
          </DialogDescription>
        </DialogHeader>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={overwrite}
            onChange={(e) => setOverwrite(e.target.checked)}
            className="mt-0.5 size-4 accent-[var(--primary)]"
          />
          <span>
            Timpa rute yang sudah ada
            <span className="block text-muted-foreground">Jika tidak dicentang, hanya pegawai tanpa rute yang diisi.</span>
          </span>
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button onClick={run} disabled={pending}>
            {pending ? "Memproses…" : "Isi otomatis"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
