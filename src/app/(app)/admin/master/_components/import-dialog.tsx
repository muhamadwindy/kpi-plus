"use client";

import { FileUp, TriangleAlert } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { EntityDef } from "@/lib/master/entities";
import type { RowError } from "@/lib/master/types";
import { importMasterAction } from "../actions";

export function ImportDialog({ def }: { def: EntityDef }) {
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<RowError[]>([]);
  const [pending, startTransition] = useTransition();

  function submit(formData: FormData) {
    startTransition(async () => {
      const result = await importMasterAction(def.key, formData);
      if (!result.ok) return setErrors(result.errors);
      toast.success(`Import selesai: ${result.inserted} ditambah, ${result.updated} diperbarui.`);
      setErrors([]);
      setOpen(false);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setErrors([]);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          <FileUp aria-hidden /> Import
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import {def.label}</DialogTitle>
          <DialogDescription>
            File .csv atau .xlsx, maksimal 1 MB. Baris dengan kode yang sudah ada akan diperbarui. Jika ada satu baris
            salah, tidak ada data yang disimpan.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-md bg-muted px-3 py-2 text-xs">
          <p className="mb-1 font-medium">Kolom yang dibaca (baris pertama):</p>
          <code className="break-all">{def.fields.map((f) => f.name).join(", ")}</code>
          <p className="mt-2">
            Contoh format:{" "}
            <a className="font-medium text-primary underline underline-offset-2" href={`/api/admin/master/${def.key}/export?format=csv`}>
              unduh data saat ini (CSV)
            </a>
          </p>
        </div>

        <form action={submit} className="grid gap-4">
          <input
            type="file"
            name="file"
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            required
            aria-label="File import"
            className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-sm file:font-medium"
          />

          {errors.length > 0 && (
            <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm">
              <p className="mb-2 flex items-center gap-2 font-medium text-destructive">
                <TriangleAlert className="size-4" aria-hidden /> Import dibatalkan, perbaiki dulu:
              </p>
              <ul className="max-h-48 list-disc space-y-1 overflow-y-auto pl-5">
                {errors.map((e, i) => (
                  <li key={i}>{e.row > 0 ? `Baris ${e.row}: ${e.message}` : e.message}</li>
                ))}
              </ul>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Mengimpor…" : "Import"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
