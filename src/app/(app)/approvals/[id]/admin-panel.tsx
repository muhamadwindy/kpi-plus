"use client";

import { Undo2, UserCog } from "lucide-react";
import { useState } from "react";
import { changeApproversAction, rollbackAction } from "@/app/(app)/admin/sheets/actions";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  sheetId: number;
  employeeId: number;
  approver1Id: number | null;
  approver2Id: number | null;
  /** Label status tujuan bila dimundurkan; null jika tidak bisa dimundurkan. */
  rollbackTo: string | null;
  canChangeApprovers: boolean;
  options: { value: string; label: string }[];
};

/** Aksi admin pada lembar berjalan: mundurkan workflow dan ganti atasan. */
export function AdminPanel({ sheetId, employeeId, approver1Id, approver2Id, rollbackTo, canChangeApprovers, options }: Props) {
  const [dialog, setDialog] = useState<"rollback" | "change" | null>(null);
  const [reason, setReason] = useState("");
  const [a1, setA1] = useState(approver1Id ? String(approver1Id) : "");
  const [a2, setA2] = useState(approver2Id ? String(approver2Id) : "");
  // Pegawai pemilik lembar tidak boleh menjadi atasannya sendiri.
  const choices = options.filter((o) => o.value !== String(employeeId));

  function open(next: "rollback" | "change") {
    setReason("");
    setA1(approver1Id ? String(approver1Id) : "");
    setA2(approver2Id ? String(approver2Id) : "");
    setDialog(next);
  }

  if (!rollbackTo && !canChangeApprovers) return null;

  const reasonField = (
    <div className="grid gap-1.5 text-foreground">
      <Label htmlFor="admin-reason">Alasan (wajib)</Label>
      <Textarea id="admin-reason" required minLength={10} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
    </div>
  );

  return (
    <section aria-labelledby="admin-title" className="grid gap-3 rounded-xl border border-dashed p-4">
      <div>
        <h2 id="admin-title" className="font-semibold">
          Aksi admin
        </h2>
        <p className="text-sm text-muted-foreground">Tercatat di riwayat lembar dan diberitahukan ke pihak terkait.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {rollbackTo && (
          <Button variant="outline" onClick={() => open("rollback")}>
            <Undo2 aria-hidden /> Mundurkan
          </Button>
        )}
        {canChangeApprovers && (
          <Button variant="outline" onClick={() => open("change")}>
            <UserCog aria-hidden /> Ganti atasan
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={dialog === "rollback"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Mundurkan workflow?"
        description={
          <div className="grid gap-3">
            <p>
              Status lembar kembali ke <strong>{rollbackTo}</strong>. Pegawai dan atasan yang harus bertindak mendapat notifikasi.
            </p>
            {reasonField}
          </div>
        }
        confirmLabel="Mundurkan"
        destructive
        onConfirm={() => rollbackAction(sheetId, reason)}
      />

      <ConfirmDialog
        open={dialog === "change"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Ganti atasan lembar ini?"
        description={
          <div className="grid gap-3">
            <p>Hanya lembar ini yang berubah; rute approval periode tetap. Atasan baru dan pegawai mendapat notifikasi.</p>
            <div className="grid gap-1.5 text-foreground">
              <Label htmlFor="admin-a1">Atasan 1</Label>
              <NativeSelect id="admin-a1" value={a1} onChange={(e) => setA1(e.target.value)}>
                <option value="">Pilih…</option>
                {choices.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-1.5 text-foreground">
              <Label htmlFor="admin-a2">Atasan 2</Label>
              <NativeSelect id="admin-a2" value={a2} onChange={(e) => setA2(e.target.value)}>
                <option value="">Tidak ada</option>
                {choices.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </NativeSelect>
            </div>
            {reasonField}
          </div>
        }
        confirmLabel="Simpan perubahan"
        onConfirm={() => changeApproversAction(sheetId, { approver1Id: a1, approver2Id: a2, reason })}
      />
    </section>
  );
}
