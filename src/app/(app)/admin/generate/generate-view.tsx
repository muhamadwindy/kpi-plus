"use client";

import { Eye, FileStack, Lock, RefreshCw, Send, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { PeriodSelect, usePeriodChoice } from "@/components/period-select";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { isPeriodLocked, type PeriodStatus } from "@/lib/domain/period";
import { type SheetStatus } from "@/lib/domain/workflow";
import { PERSPECTIVE_LABEL } from "@/lib/master/entities";
import type { PreviewData } from "@/lib/sheets/generate";
import { blastAction, generateAction } from "./actions";

type Entry = { period: { id: number; name: string; status: PeriodStatus }; data: PreviewData };
type Option = { value: string; label: string };
type PreviewSheet = PreviewData["preview"][number];

const STATUS_ORDER: SheetStatus[] = ["PREVIEW", "SELF_ASSESSMENT", "APPROVAL_1", "APPROVAL_2", "REJECTED", "DONE"];

export function GenerateView({ entries, initialId, periods }: { entries: Entry[]; initialId: number; periods: Option[] }) {
  const [entry, setPeriodId] = usePeriodChoice(entries, initialId);
  return <GenerateBody key={entry.period.id} {...entry} periods={periods} onPeriodChange={setPeriodId} />;
}

function GenerateBody({ period, periods, data, onPeriodChange }: Entry & { periods: Option[]; onPeriodChange: (id: number) => void }) {
  const locked = isPeriodLocked(period.status);
  const [blastOpen, setBlastOpen] = useState(false);
  // null = tidak ada; "all" = generate semua; selain itu generate ulang satu lembar.
  const [regenerate, setRegenerate] = useState<"all" | PreviewSheet | null>(null);
  const [detail, setDetail] = useState<PreviewSheet | null>(null);
  const broken = data.preview.filter((s) => s.issues.length);
  const total = Object.values(data.counts).reduce((a, b) => a + b, 0);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end gap-3">
        <PeriodSelect value={period.id} options={periods} onChange={onPeriodChange} />
        {!locked && (
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <Button variant="outline" onClick={() => setRegenerate("all")}>
              <RefreshCw aria-hidden /> Generate semua
            </Button>
            <Button disabled={data.preview.length === 0} onClick={() => setBlastOpen(true)}>
              <Send aria-hidden /> Blast {data.preview.length > 0 && `(${data.preview.length})`}
            </Button>
          </div>
        )}
      </div>

      {locked && (
        <p className="flex items-center gap-2 rounded-lg border bg-muted px-4 py-3 text-sm">
          <Lock className="size-4 shrink-0" aria-hidden /> {period.name} sudah ditutup.
        </p>
      )}

      {/* Ringkasan status */}
      <section aria-label="Ringkasan status lembar" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {STATUS_ORDER.map((s) => (
          <div key={s} className="rounded-xl border bg-card p-4">
            <StatusBadge status={s} />
            <p className="mt-3 text-2xl font-semibold tabular-nums">{data.counts[s] ?? 0}</p>
          </div>
        ))}
      </section>

      {(data.withoutRoute.length > 0 || data.notGenerated.length > 0) && (
        <section className="grid gap-2 rounded-lg border border-highlight/50 bg-highlight/10 px-4 py-3 text-sm">
          {data.notGenerated.length > 0 && (
            <p>
              <span className="font-medium">{data.notGenerated.length} pegawai</span> siap tetapi belum di-generate. Klik{" "}
              <span className="font-medium">Generate semua</span>.
            </p>
          )}
          {data.withoutRoute.length > 0 && (
            <p>
              <span className="font-medium">{data.withoutRoute.length} pegawai</span> tidak mendapat lembar karena belum punya atasan
              di rute approval: {data.withoutRoute.map((e) => e.name).join(", ")}.{" "}
              <Link href="/admin/routes" className="font-medium text-primary underline underline-offset-2">
                Atur rute
              </Link>
            </p>
          )}
        </section>
      )}

      <section className="grid gap-3">
        <div>
          <h2 className="font-semibold">Preview</h2>
          <p className="text-sm text-muted-foreground">
            Periksa item, total bobot, dan atasan. Setelah memperbaiki data master atau rute, generate ulang lembar yang
            bersangkutan.
          </p>
        </div>

        {data.preview.length === 0 ? (
          <EmptyState
            icon={FileStack}
            title={total ? "Tidak ada lembar di tahap preview" : "Belum ada lembar"}
            description={
              total
                ? "Semua lembar periode ini sudah dikirim ke pegawai."
                : "Klik Generate semua untuk membuat lembar dari data master dan rute approval."
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Pegawai</TableHead>
                <TableHead className="text-right">Item</TableHead>
                <TableHead className="text-right">Bobot</TableHead>
                <TableHead>Atasan 1</TableHead>
                <TableHead>Atasan 2</TableHead>
                <TableHead>Pemeriksaan</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Aksi</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.preview.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <div className="font-medium">{s.name}</div>
                    <div className="text-xs text-muted-foreground">{s.position}</div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{s.items.length}</TableCell>
                  <TableCell className={s.weight === 100 ? "text-right tabular-nums" : "text-right font-semibold text-destructive tabular-nums"}>
                    {s.weight}
                  </TableCell>
                  <TableCell>{s.approver1 ?? "—"}</TableCell>
                  <TableCell>{s.approver2 ?? <span className="text-muted-foreground">—</span>}</TableCell>
                  <TableCell>
                    {s.issues.length ? (
                      <Badge variant="destructive">
                        <TriangleAlert className="size-3" aria-hidden /> {s.issues[0]}
                      </Badge>
                    ) : (
                      <Badge>Siap</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" className="size-8 px-0" onClick={() => setDetail(s)} aria-label={`Lihat item ${s.name}`}>
                        <Eye aria-hidden />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="size-8 px-0"
                        onClick={() => setRegenerate(s)}
                        aria-label={`Generate ulang ${s.name}`}
                      >
                        <RefreshCw aria-hidden />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      <Dialog open={detail !== null} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{detail?.name}</DialogTitle>
            <DialogDescription>
              {detail?.position} · {detail?.unit}
            </DialogDescription>
          </DialogHeader>
          {detail && (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Indikator</TableHead>
                  <TableHead>Perspektif</TableHead>
                  <TableHead className="text-right">Bobot</TableHead>
                  <TableHead className="text-right">Target</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {detail.items.map((i, idx) => (
                  <TableRow key={idx}>
                    <TableCell>{i.name}</TableCell>
                    <TableCell className="text-muted-foreground">{PERSPECTIVE_LABEL[i.perspective]}</TableCell>
                    <TableCell className="text-right tabular-nums">{i.weight}</TableCell>
                    <TableCell className="text-right whitespace-nowrap tabular-nums">
                      {i.target.toLocaleString("id-ID")} {i.unit}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="font-semibold hover:bg-transparent">
                  <TableCell colSpan={2}>Total bobot</TableCell>
                  <TableCell className={detail.weight === 100 ? "text-right" : "text-right text-destructive"}>{detail.weight}</TableCell>
                  <TableCell />
                </TableRow>
              </TableBody>
            </Table>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={regenerate !== null}
        onOpenChange={(open) => !open && setRegenerate(null)}
        title={regenerate === "all" ? "Generate semua lembar?" : `Generate ulang lembar ${regenerate?.name ?? ""}?`}
        description={
          regenerate === "all"
            ? `Lembar dibuat untuk pegawai yang belum punya lembar. Lembar yang masih preview dibuat ulang dari data master dan rute terbaru. Lembar yang sudah dikirim ke pegawai tidak berubah.`
            : "Item dan atasan lembar ini diganti dengan data master dan rute terbaru."
        }
        confirmLabel={regenerate === "all" ? "Generate" : "Generate ulang"}
        onConfirm={() => generateAction(period.id, regenerate === "all" || !regenerate ? undefined : regenerate.employeeId)}
      />

      <ConfirmDialog
        open={blastOpen}
        onOpenChange={setBlastOpen}
        title={`Blast ${data.preview.length} lembar?`}
        description={
          broken.length ? (
            <span className="text-destructive">
              {broken.length} lembar masih bermasalah. Blast akan ditolak sampai semuanya siap.
            </span>
          ) : period.status !== "OPEN" ? (
            "Periode masih draf. Buka periode di halaman Periode sebelum blast."
          ) : (
            "Semua lembar preview dikirim ke pegawai dan berstatus self assessment. Pegawai menerima notifikasi. Setelah ini lembar tidak bisa di-generate ulang."
          )
        }
        confirmLabel="Blast sekarang"
        onConfirm={() => blastAction(period.id)}
      />
    </div>
  );
}
