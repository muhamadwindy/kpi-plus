"use client";

import { ChevronDown, Search, SearchX } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AuditRow } from "@/lib/db/queries/audit";
import { AUDIT_ENTITY_LABEL, auditChanges, auditKind } from "@/lib/domain/audit";
import { cn } from "@/lib/utils";

const KIND = {
  create: { label: "Tambah", variant: "default" },
  update: { label: "Ubah", variant: "warning" },
  delete: { label: "Hapus", variant: "destructive" },
} as const;

const dateTime = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

export function AuditView({ rows }: { rows: AuditRow[] }) {
  const [entity, setEntity] = useState("");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<number | null>(null);

  const entities = useMemo(() => [...new Set(rows.map((r) => r.entity))].sort(), [rows]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) => (!entity || r.entity === entity) && (!q || r.actor.toLowerCase().includes(q) || r.entityId.toLowerCase().includes(q)),
    );
  }, [rows, entity, query]);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid w-full gap-2 sm:w-56">
          <Label htmlFor="entity">Data</Label>
          <NativeSelect id="entity" value={entity} onChange={(e) => setEntity(e.target.value)}>
            <option value="">Semua data</option>
            {entities.map((e) => (
              <option key={e} value={e}>
                {AUDIT_ENTITY_LABEL[e] ?? e}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="relative w-full sm:w-64">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Cari pelaku atau ID"
            placeholder="Cari pelaku atau ID"
            className="pl-8"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <p className="text-sm text-muted-foreground sm:ml-auto">{filtered.length} entri</p>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={SearchX} title="Tidak ada entri" description="Belum ada perubahan yang tercatat, atau filter terlalu sempit." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Waktu</TableHead>
              <TableHead>Pelaku</TableHead>
              <TableHead>Data</TableHead>
              <TableHead>Aksi</TableHead>
              <TableHead className="w-10">
                <span className="sr-only">Detail</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((r) => {
              const kind = KIND[auditKind(r.before, r.after)];
              const expanded = open === r.id;
              return (
                <Fragment key={r.id}>
                  <TableRow>
                    <TableCell className="whitespace-nowrap tabular-nums">{dateTime.format(new Date(r.createdAt))}</TableCell>
                    <TableCell>{r.actor}</TableCell>
                    <TableCell>
                      {AUDIT_ENTITY_LABEL[r.entity] ?? r.entity} <span className="text-muted-foreground">#{r.entityId}</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={kind.variant}>{kind.label}</Badge>
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-label={expanded ? "Tutup detail" : "Lihat detail"}
                        onClick={() => setOpen(expanded ? null : r.id)}
                        className="grid size-8 place-items-center rounded-md hover:bg-muted"
                      >
                        <ChevronDown className={cn("size-4 transition-transform", expanded && "rotate-180")} aria-hidden />
                      </button>
                    </TableCell>
                  </TableRow>
                  {expanded && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={5} className="bg-muted/40">
                        <dl className="grid gap-1 text-sm sm:grid-cols-[minmax(8rem,auto)_1fr]">
                          {auditChanges(r.before, r.after).map((c) => (
                            <Fragment key={c.field}>
                              <dt className="font-medium">{c.field}</dt>
                              <dd className="break-all">
                                <span className="text-muted-foreground line-through decoration-1">{c.before}</span>
                                <span aria-hidden> → </span>
                                <span className="sr-only">menjadi</span>
                                {c.after}
                              </dd>
                            </Fragment>
                          ))}
                        </dl>
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
