"use client";

import { Handshake, Plus, X } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { FormField } from "@/components/form-field";
import { SelectField } from "@/components/select-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import { createDelegationAction, deleteDelegationAction } from "./actions";

type Option = { value: string; label: string };
type Row = {
  id: number;
  approverId: number;
  approverName: string;
  delegateName: string;
  startDate: string;
  endDate: string;
  state: "active" | "upcoming" | "ended";
};
type Props = { isAdmin: boolean; canCreate: boolean; selfId: number | null; people: Option[]; today: string; rows: Row[] };

const STATE = {
  active: { label: "Berlaku", variant: "default" },
  upcoming: { label: "Akan datang", variant: "warning" },
  ended: { label: "Selesai", variant: "muted" },
} as const;

export function DelegationsView({ isAdmin, canCreate, selfId, people, today, rows }: Props) {
  const [formOpen, setFormOpen] = useState(false);
  const [cancelling, setCancelling] = useState<Row | null>(null);

  return (
    <div className="grid gap-4">
      {canCreate && (
        <div className="flex justify-end">
          <Button onClick={() => setFormOpen(true)}>
            <Plus aria-hidden /> Buat delegasi
          </Button>
        </div>
      )}

      {rows.length === 0 ? (
        <EmptyState
          icon={Handshake}
          title="Belum ada delegasi"
          description={
            canCreate
              ? "Saat Anda cuti atau dinas, tunjuk pengganti agar persetujuan lembar bawahan tidak tertahan."
              : "Menu ini untuk atasan pada rute approval."
          }
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {isAdmin && <TableHead>Atasan</TableHead>}
              <TableHead>Pengganti</TableHead>
              <TableHead>Rentang</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Aksi</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                {isAdmin && <TableCell className="font-medium">{row.approverName}</TableCell>}
                <TableCell>{row.delegateName}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatDate(row.startDate)} – {formatDate(row.endDate)}
                </TableCell>
                <TableCell>
                  <Badge variant={STATE[row.state].variant}>{STATE[row.state].label}</Badge>
                </TableCell>
                <TableCell>
                  {row.state !== "ended" && (isAdmin || row.approverId === selfId) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="size-8 px-0 text-destructive hover:text-destructive"
                      onClick={() => setCancelling(row)}
                      aria-label={`Batalkan delegasi ke ${row.delegateName}`}
                    >
                      <X aria-hidden />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Buat delegasi</DialogTitle>
            <DialogDescription>Selama rentang tanggal ini, pengganti bisa menyetujui atau menolak lembar atas nama atasan.</DialogDescription>
          </DialogHeader>
          {formOpen && <DelegationForm isAdmin={isAdmin} selfId={selfId} people={people} today={today} onDone={() => setFormOpen(false)} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={cancelling !== null}
        onOpenChange={(open) => !open && setCancelling(null)}
        title="Batalkan delegasi?"
        description={`${cancelling?.delegateName ?? ""} tidak lagi bisa menyetujui atas nama ${cancelling?.approverName ?? ""}.`}
        confirmLabel="Batalkan delegasi"
        destructive
        onConfirm={() => deleteDelegationAction(cancelling!.id)}
      />
    </div>
  );
}

function DelegationForm({
  isAdmin,
  selfId,
  people,
  today,
  onDone,
}: {
  isAdmin: boolean;
  selfId: number | null;
  people: Option[];
  today: string;
  onDone: () => void;
}) {
  const [state, action, pending] = useActionState(createDelegationAction, {});
  const v = (name: string, fallback = "") => state.values?.[name] ?? fallback;

  useEffect(() => {
    if (state.success) {
      toast.success(state.success);
      onDone();
    }
  }, [state, onDone]);

  return (
    <form action={action} className="grid gap-4" key={JSON.stringify(state.values ?? {})}>
      {isAdmin && (
        <SelectField
          name="approver_id"
          label="Atasan"
          options={people}
          emptyLabel="Pilih…"
          required
          defaultValue={v("approver_id")}
          errors={state.fieldErrors?.approver_id}
        />
      )}
      <SelectField
        name="delegate_id"
        label="Pengganti"
        options={isAdmin ? people : people.filter((p) => p.value !== String(selfId))}
        emptyLabel="Pilih…"
        required
        defaultValue={v("delegate_id")}
        errors={state.fieldErrors?.delegate_id}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          name="start_date"
          label="Mulai"
          type="date"
          required
          min={today}
          defaultValue={v("start_date", today)}
          errors={state.fieldErrors?.start_date}
        />
        <FormField
          name="end_date"
          label="Selesai"
          type="date"
          required
          min={today}
          defaultValue={v("end_date")}
          errors={state.fieldErrors?.end_date}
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
