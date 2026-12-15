"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { EntityDef } from "@/lib/master/entities";
import { type ListRow, rowLabel } from "@/lib/master/types";
import { deleteMasterAction } from "../actions";

type Props = { def: EntityDef; row: ListRow | null; onOpenChange: (open: boolean) => void };

export function DeleteDialog({ def, row, onOpenChange }: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const label = row ? rowLabel(row) : "";

  function confirm() {
    if (!row) return;
    startTransition(async () => {
      const result = await deleteMasterAction(def.key, row.id);
      if (result.error) return setError(result.error);
      toast.success(result.success ?? "Data dihapus.");
      onOpenChange(false);
    });
  }

  return (
    <Dialog
      open={row !== null}
      onOpenChange={(open) => {
        if (!open) setError(null);
        onOpenChange(open);
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Hapus {def.singular}?</DialogTitle>
          <DialogDescription>
            <span className="font-medium text-foreground">{label}</span> akan dihapus permanen. Perubahan ini tercatat di audit log.
          </DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button onClick={confirm} disabled={pending} className="bg-destructive text-white hover:bg-destructive/90">
            {pending ? "Menghapus…" : "Hapus"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
