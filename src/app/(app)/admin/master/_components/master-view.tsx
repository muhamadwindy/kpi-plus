"use client";

import { Download, Pencil, Plus, SearchX, Search, Trash2, TriangleAlert, Database } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { totalWeight } from "@/lib/domain/scoring";
import type { EntityDef, FieldDef, OptionMap } from "@/lib/master/entities";
import { type ListRow, rowLabel } from "@/lib/master/types";
import { DeleteDialog } from "./delete-dialog";
import { resolveOptions } from "./field-input";
import { ImportDialog } from "./import-dialog";
import { RowFormDialog } from "./row-form-dialog";

type Props = { def: EntityDef; rows: ListRow[]; options: OptionMap };

function Cell({ field, value, options }: { field: FieldDef; value: string; options: OptionMap }) {
  if (field.type === "boolean") {
    return value === "true" ? <Badge>Aktif</Badge> : <Badge variant="muted">Nonaktif</Badge>;
  }
  if (!value) return <span className="text-muted-foreground">—</span>;
  if (field.type === "select") {
    const label = resolveOptions(field, options).find((o) => o.value === value)?.label;
    // Untuk referensi (kode · nama) tampilkan kode saja; nama lengkap lewat tooltip.
    return typeof field.options === "string" ? (
      <span title={label} className="font-mono text-xs">
        {value}
      </span>
    ) : (
      <span>{label ?? value}</span>
    );
  }
  if (field.name === "code" || field.name === "nip") return <span className="font-mono text-xs">{value}</span>;
  if (field.type === "number") return <span className="tabular-nums">{Number(value).toLocaleString("id-ID")}</span>;
  return <span className="line-clamp-2">{value}</span>;
}

/** Posisi yang total bobot KPI-nya belum 100 (khusus halaman mapping). */
function useWeightIssues(def: EntityDef, rows: ListRow[]) {
  return useMemo(() => {
    if (def.key !== "position-kpi") return [];
    const byPosition = new Map<string, { weight: number }[]>();
    for (const r of rows) byPosition.set(r.position_code, [...(byPosition.get(r.position_code) ?? []), { weight: Number(r.weight) }]);
    return [...byPosition].map(([code, items]) => ({ code, total: totalWeight(items) })).filter((p) => p.total !== 100);
  }, [def.key, rows]);
}

export function MasterView({ def, rows, options }: Props) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<ListRow | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<ListRow | null>(null);
  const weightIssues = useWeightIssues(def, rows);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => def.fields.some((f) => (r[f.name] ?? "").toLowerCase().includes(q)));
  }, [query, rows, def.fields]);

  function openForm(row: ListRow | null) {
    setEditing(row);
    setFormOpen(true);
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Cari ${def.label.toLowerCase()}…`}
            aria-label={`Cari ${def.label}`}
            className="pl-8"
          />
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {filtered.length} dari {rows.length} data
        </p>
        <div className="ml-auto flex flex-wrap gap-2">
          <ImportDialog def={def} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <Download aria-hidden /> Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <a href={`/api/admin/master/${def.key}/export?format=xlsx`}>Excel (.xlsx)</a>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href={`/api/admin/master/${def.key}/export?format=csv`}>CSV</a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button onClick={() => openForm(null)}>
            <Plus aria-hidden /> Tambah
          </Button>
        </div>
      </div>

      {weightIssues.length > 0 && (
        <div role="status" className="flex gap-3 rounded-lg border border-highlight/50 bg-highlight/10 px-4 py-3 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            Total bobot belum 100 untuk:{" "}
            {weightIssues.map((p, i) => (
              <span key={p.code}>
                {i > 0 && ", "}
                <span className="font-mono text-xs">{p.code}</span> ({p.total})
              </span>
            ))}
            . Lembar untuk posisi ini tidak bisa di-generate.
          </p>
        </div>
      )}

      {rows.length === 0 ? (
        <EmptyState
          icon={Database}
          title={`Belum ada ${def.label.toLowerCase()}`}
          description="Tambah satu per satu atau import dari file CSV/Excel."
          action={
            <Button onClick={() => openForm(null)}>
              <Plus aria-hidden /> Tambah {def.singular}
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState icon={SearchX} title="Tidak ada yang cocok" description={`Tidak ada data yang mengandung "${query}".`} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {def.fields.map((f) => (
                <TableHead key={f.name} className={f.type === "number" ? "text-right" : undefined}>
                  {f.label}
                </TableHead>
              ))}
              <TableHead className="w-24 text-right">
                <span className="sr-only">Aksi</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((row) => (
              <TableRow key={row.id}>
                {def.fields.map((f) => (
                  <TableCell key={f.name} className={f.type === "number" ? "text-right" : undefined}>
                    <Cell field={f} value={row[f.name] ?? ""} options={options} />
                  </TableCell>
                ))}
                <TableCell className="text-right whitespace-nowrap">
                  <Button variant="ghost" size="sm" className="size-8 px-0" onClick={() => openForm(row)} aria-label={`Ubah ${rowLabel(row)}`}>
                    <Pencil aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="size-8 px-0 text-destructive hover:text-destructive"
                    onClick={() => setDeleting(row)}
                    aria-label={`Hapus ${rowLabel(row)}`}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <RowFormDialog def={def} options={options} row={editing} open={formOpen} onOpenChange={setFormOpen} />
      <DeleteDialog def={def} row={deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </div>
  );
}
