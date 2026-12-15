"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { GradeBadge } from "@/components/grade-badge";
import { PeriodSelect, usePeriodChoice } from "@/components/period-select";
import { StatusBadge } from "@/components/status-badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { SheetStatus } from "@/lib/db/enums";
import { STATUS_LABEL } from "@/lib/domain/workflow";
import type { PeriodSheetRow } from "@/lib/sheets/queries";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string };
type Entry = { period: { id: number }; sheets: PeriodSheetRow[] };

const FILTERS: SheetStatus[] = ["SELF_ASSESSMENT", "APPROVAL_1", "APPROVAL_2", "REJECTED", "DONE"];

export function SheetsView({ entries, initialId, periods }: { entries: Entry[]; initialId: number; periods: Option[] }) {
  const [entry, setPeriodId] = usePeriodChoice(entries, initialId);
  const [status, setStatus] = useState<SheetStatus | null>(null);
  const [query, setQuery] = useState("");

  const sheets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entry.sheets.filter(
      (s) => (!status || s.status === status) && (!q || s.name.toLowerCase().includes(q) || s.nip.toLowerCase().includes(q)),
    );
  }, [entry, status, query]);

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end gap-3">
        <PeriodSelect value={entry.period.id} options={periods} onChange={setPeriodId} />
        <div className="grid w-full gap-2 sm:w-64">
          <Label htmlFor="q">Cari pegawai</Label>
          <Input id="q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nama atau NIP" />
        </div>
      </div>

      <div role="group" aria-label="Filter status" className="flex flex-wrap gap-2">
        {[null, ...FILTERS].map((s) => (
          <button
            key={s ?? "all"}
            type="button"
            aria-pressed={s === status}
            onClick={() => setStatus(s)}
            className={cn(
              "rounded-full border px-3 py-1 text-sm transition-colors hover:bg-muted",
              s === status && "border-primary bg-primary text-primary-foreground hover:bg-primary/90",
            )}
          >
            {s ? STATUS_LABEL[s] : "Semua"}
          </button>
        ))}
      </div>

      {sheets.length === 0 ? (
        <EmptyState icon={Search} title="Tidak ada lembar" description="Coba ubah filter status atau kata kunci." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Pegawai</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Atasan 1</TableHead>
              <TableHead>Atasan 2</TableHead>
              <TableHead className="text-right">Skor</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sheets.map((s) => (
              <TableRow key={s.id}>
                <TableCell>
                  <Link href={`/approvals/${s.id}`} className="font-medium text-primary underline-offset-2 hover:underline">
                    {s.name}
                  </Link>
                  <div className="text-xs text-muted-foreground">
                    {s.nip} · {s.position}
                  </div>
                </TableCell>
                <TableCell>
                  <StatusBadge status={s.status} />
                </TableCell>
                <TableCell>{s.approver1 ?? "—"}</TableCell>
                <TableCell>{s.approver2 ?? <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell className="text-right">{s.score === null ? "—" : <GradeBadge score={s.score} showScore />}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <p className="text-sm text-muted-foreground">{sheets.length} lembar</p>
    </div>
  );
}
