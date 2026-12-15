"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { EntityDef, OptionMap } from "@/lib/master/entities";
import type { ListRow } from "@/lib/master/types";
import { saveMasterAction } from "../actions";
import { FieldInput } from "./field-input";

type Props = {
  def: EntityDef;
  options: OptionMap;
  /** null = tambah baru. */
  row: ListRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function RowFormDialog({ def, options, row, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{row ? `Ubah ${def.singular}` : `Tambah ${def.singular}`}</DialogTitle>
          <DialogDescription>{def.description}</DialogDescription>
        </DialogHeader>
        {/* key: form dibuat ulang setiap dibuka supaya pesan error lama hilang. */}
        {open && <RowForm key={row?.id ?? "new"} def={def} options={options} row={row} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function RowForm({ def, options, row, onDone }: { def: EntityDef; options: OptionMap; row: ListRow | null; onDone: () => void }) {
  const [state, action, pending] = useActionState(saveMasterAction.bind(null, def.key, row?.id ?? null), {});

  useEffect(() => {
    if (state.success) {
      toast.success(state.success);
      onDone();
    }
  }, [state, onDone]);

  return (
    <form action={action} className="grid gap-4">
      {def.fields.map((field) => (
        <FieldInput
          // Ganti key saat isian dikembalikan server, supaya defaultValue baru dipakai.
          key={`${field.name}-${state.values ? "returned" : "initial"}-${state.values?.[field.name] ?? ""}`}
          field={field}
          options={options}
          defaultValue={state.values?.[field.name] ?? row?.[field.name] ?? (field.type === "boolean" ? "true" : "")}
          errors={state.fieldErrors?.[field.name]}
        />
      ))}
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
