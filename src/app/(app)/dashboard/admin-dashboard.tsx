"use client";

import { Download, Hourglass, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { ColumnBars, HorizontalBars } from "@/components/charts";
import { EmptyState } from "@/components/empty-state";
import { PeriodSelect, usePeriodChoice } from "@/components/period-select";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AdminDashboard as Data } from "@/lib/dashboard/queries";
import { STUCK_DAYS } from "@/lib/domain/dashboard";
import { PERSPECTIVE_LABEL } from "@/lib/master/entities";

type Entry = { period: { id: number; name: string }; data: Data };
type Option = { value: string; label: string };

async function downloadExcel(periodId: number) {
  const res = await fetch("/api/export/period", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ periodId }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Export gagal.");
  const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "rekap-kpi.xlsx";
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

export function AdminDashboard({ entries, initialId, periods }: { entries: Entry[]; initialId: number; periods: Option[] }) {
  const [{ period, data }, setPeriodId] = usePeriodChoice(entries, initialId);
  const [exporting, setExporting] = useState(false);

  async function onExport() {
    setExporting(true);
    try {
      await downloadExcel(period.id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export gagal.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <section aria-labelledby="admin-title" className="grid gap-5">
      <div className="flex flex-wrap items-end gap-3">
        <h2 id="admin-title" className="sr-only">
          Ringkasan periode
        </h2>
        <PeriodSelect value={period.id} options={periods} onChange={setPeriodId} />
        <Button variant="outline" className="sm:ml-auto" onClick={onExport} disabled={exporting || data.total === 0}>
          {exporting ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />} Export Excel
        </Button>
      </div>

      {data.total === 0 ? (
        <EmptyState icon={Hourglass} title="Belum ada lembar" description={`Lembar ${period.name} belum digenerate.`} />
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="Jumlah lembar per status">
            {data.statuses.map((s) => (
              <li key={s.status} className="grid gap-2 rounded-xl border bg-card p-4">
                <StatusBadge status={s.status} />
                <span className="text-2xl font-semibold tabular-nums">{s.count}</span>
                <span className="text-xs text-muted-foreground">{Math.round((s.count / data.total) * 100)}% dari {data.total}</span>
              </li>
            ))}
          </ul>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Distribusi predikat</CardTitle>
                <CardDescription>
                  {data.doneCount} lembar selesai
                  {data.averageScore !== null && ` · rata-rata skor ${data.averageScore.toFixed(2)}`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {data.doneCount === 0 ? (
                  <p className="text-sm text-muted-foreground">Belum ada lembar yang selesai di periode ini.</p>
                ) : (
                  <ColumnBars
                    label="Jumlah lembar selesai per predikat"
                    format={(v) => `${v} lembar`}
                    data={data.grades.map((g) => ({ label: g.label, value: g.count, color: `var(--grade-${g.key})` }))}
                  />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Capaian per perspektif BSC</CardTitle>
                <CardDescription>Rata-rata capaian indikator di lembar selesai, maksimal 120%</CardDescription>
              </CardHeader>
              <CardContent>
                {data.doneCount === 0 ? (
                  <p className="text-sm text-muted-foreground">Belum ada lembar yang selesai di periode ini.</p>
                ) : (
                  <HorizontalBars
                    label="Rata-rata capaian per perspektif"
                    reference={100}
                    domain={[0, 120]}
                    format={(v) => `${v.toFixed(1)}%`}
                    data={data.perspectives.map((p) => ({
                      label: PERSPECTIVE_LABEL[p.perspective],
                      value: p.average,
                      hint: `${p.count} indikator`,
                    }))}
                  />
                )}
              </CardContent>
            </Card>
          </div>

          {data.units.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Rata-rata skor per unit</CardTitle>
                <CardDescription>Garis putus-putus = skor 100 (Sangat Baik)</CardDescription>
              </CardHeader>
              <CardContent>
                <HorizontalBars
                  label="Rata-rata skor lembar selesai per unit"
                  reference={100}
                  data={data.units.map((u) => ({ label: u.name, value: u.average, hint: `${u.count} pegawai` }))}
                />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Tertahan di approval</CardTitle>
              <CardDescription>Menunggu keputusan atasan {STUCK_DAYS} hari atau lebih</CardDescription>
            </CardHeader>
            <CardContent>
              {data.stuck.length === 0 ? (
                <p className="text-sm text-muted-foreground">Tidak ada lembar yang tertahan.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Pegawai</TableHead>
                      <TableHead>Tahap</TableHead>
                      <TableHead>Menunggu</TableHead>
                      <TableHead className="text-right">Lama</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.stuck.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>
                          <Link href={`/approvals/${s.id}`} className="font-medium text-primary underline-offset-2 hover:underline">
                            {s.name}
                          </Link>
                          <div className="text-xs text-muted-foreground">{s.nip}</div>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={s.status} />
                        </TableCell>
                        <TableCell>{s.approver ?? "—"}</TableCell>
                        <TableCell className="text-right tabular-nums">{s.days} hari</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </section>
  );
}
