"use client";

import { CheckCircle2, FileText, MessageSquarePlus, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { GradeBadge } from "@/components/grade-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PERSPECTIVE_LABEL, POLARITY_LABEL } from "@/lib/master/entities";
import type { SheetDetail } from "@/lib/sheets/queries";
import { celebrate } from "@/lib/celebrate";
import { approveAction, rejectAction } from "../actions";

const fmt = (n: number | null) => (n === null ? "—" : n.toLocaleString("id-ID", { maximumFractionDigits: 2 }));

type Props = {
  sheet: SheetDetail;
  /** Lembar sedang menunggu keputusan pengguna ini. */
  canDecide: boolean;
  /** Label tahap, mis. "atasan 1", dan nama atasan yang diwakili bila lewat delegasi. */
  stage: string;
  onBehalfOf: string | null;
};

export function ReviewPanel({ sheet, canDecide, stage, onBehalfOf }: Props) {
  const router = useRouter();
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [openNote, setOpenNote] = useState<Set<number>>(new Set());
  const [dialog, setDialog] = useState<"approve" | "reject" | null>(null);
  const [approveNote, setApproveNote] = useState("");
  const [reason, setReason] = useState("");
  const noteCount = Object.values(notes).filter((n) => n.trim()).length;
  const finalStage = sheet.status === "APPROVAL_2" || sheet.approver2 === null;

  async function decide(run: () => ReturnType<typeof approveAction>) {
    const result = await run();
    // Setelah diputuskan, lembar keluar dari antrean; kembali ke daftar.
    if (!result.error) router.push("/approvals");
    return result;
  }

  return (
    <div className="grid gap-4">
      <ul className="grid gap-3">
        {sheet.items.map((item, index) => {
          const noteOpen = openNote.has(item.id);
          return (
            <li key={item.id} className="grid gap-3 rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">
                    {index + 1}. {PERSPECTIVE_LABEL[item.perspective]} · {POLARITY_LABEL[item.polarity]}
                  </p>
                  <h3 className="font-medium">{item.name}</h3>
                </div>
                <Badge variant={item.source === "CUSTOM" ? "warning" : "muted"}>{item.source === "CUSTOM" ? "Custom" : "Master"}</Badge>
              </div>
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
                <div>
                  <dt className="text-muted-foreground">Bobot</dt>
                  <dd className="tabular-nums">{fmt(item.weight)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Target</dt>
                  <dd className="tabular-nums">
                    {fmt(item.target)} {item.unit}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Realisasi</dt>
                  <dd className="tabular-nums">
                    {fmt(item.actual)} {item.actual !== null && item.unit}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Capaian</dt>
                  <dd className="tabular-nums">{item.achievement === null ? "—" : `${fmt(item.achievement)}%`}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Skor</dt>
                  <dd className="font-semibold tabular-nums">{fmt(item.score)}</dd>
                </div>
              </dl>
              <div className="flex flex-wrap items-center gap-3 border-t pt-3 text-sm">
                {item.hasEvidence ? (
                  <a
                    href={`/api/evidence/${item.id}`}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex items-center gap-1 font-medium text-primary underline-offset-2 hover:underline"
                  >
                    <FileText className="size-4" aria-hidden /> Lihat bukti dukung
                  </a>
                ) : (
                  <span className="text-muted-foreground">Tanpa bukti dukung</span>
                )}
                {canDecide && !noteOpen && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="ml-auto"
                    onClick={() => setOpenNote((prev) => new Set(prev).add(item.id))}
                  >
                    <MessageSquarePlus aria-hidden /> Beri catatan
                  </Button>
                )}
              </div>
              {canDecide && noteOpen && (
                <div className="grid gap-1.5">
                  <Label htmlFor={`note-${item.id}`}>Catatan untuk indikator ini</Label>
                  <Textarea
                    id={`note-${item.id}`}
                    maxLength={500}
                    placeholder="Mis. lampirkan laporan bulanan sebagai bukti realisasi."
                    value={notes[item.id] ?? ""}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">Catatan dikirim bersama penolakan dan tampil di lembar pegawai.</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="sticky bottom-0 z-20 -mx-4 -mb-4 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:-mx-6 md:-mb-6">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 md:px-6">
          <p className="flex items-center gap-2 text-sm">
            Skor {sheet.score === null ? <span className="text-muted-foreground">—</span> : <GradeBadge score={sheet.score} showScore />}
          </p>
          {canDecide ? (
            <div className="flex flex-wrap gap-2 sm:ml-auto">
              <Button variant="outline" onClick={() => setDialog("reject")}>
                <XCircle aria-hidden /> Kembalikan{noteCount > 0 && ` (${noteCount} catatan)`}
              </Button>
              <Button onClick={() => setDialog("approve")}>
                <CheckCircle2 aria-hidden /> Setujui
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground sm:ml-auto">Lembar ini tidak sedang menunggu keputusan Anda.</p>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={dialog === "approve"}
        onOpenChange={(open) => !open && setDialog(null)}
        title={finalStage ? "Setujui final?" : "Setujui dan teruskan ke atasan 2?"}
        description={
          <div className="grid gap-3">
            <p>
              {finalStage
                ? `Penilaian ${sheet.employee.name} selesai dengan skor ${fmt(sheet.score)}. Pegawai mendapat notifikasi.`
                : `Lembar diteruskan ke ${sheet.approver2}. Pegawai dan atasan 2 mendapat notifikasi.`}
              {onBehalfOf && ` Anda menyetujui sebagai ${stage} atas nama ${onBehalfOf}.`}
            </p>
            <div className="grid gap-1.5 text-foreground">
              <Label htmlFor="approve-note">Catatan (opsional)</Label>
              <Textarea id="approve-note" maxLength={1000} value={approveNote} onChange={(e) => setApproveNote(e.target.value)} />
            </div>
          </div>
        }
        confirmLabel={finalStage ? "Setujui final" : "Setujui"}
        onConfirm={async () => {
          const result = await decide(() => approveAction(sheet.id, approveNote));
          if (!result.error && finalStage) void celebrate();
          return result;
        }}
      />

      <ConfirmDialog
        open={dialog === "reject"}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Kembalikan lembar ke pegawai?"
        description={
          <div className="grid gap-3">
            <p>
              {sheet.employee.name} memperbaiki lembar lalu submit ulang, dan pemeriksaan dimulai lagi dari atasan 1.
              {noteCount > 0 ? ` ${noteCount} catatan per indikator ikut dikirim.` : " Anda juga bisa memberi catatan per indikator sebelum mengembalikan."}
            </p>
            <div className="grid gap-1.5 text-foreground">
              <Label htmlFor="reject-reason">Alasan (wajib)</Label>
              <Textarea
                id="reject-reason"
                required
                minLength={10}
                maxLength={1000}
                placeholder="Jelaskan apa yang perlu diperbaiki."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>
          </div>
        }
        confirmLabel="Kembalikan"
        destructive
        onConfirm={() => decide(() => rejectAction(sheet.id, reason, notes))}
      />
    </div>
  );
}
