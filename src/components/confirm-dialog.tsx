"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type Result = { error?: string; success?: string; fieldErrors?: Record<string, string[] | undefined> };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<Result>;
};

/** Konfirmasi aksi yang menjalankan server action; error tampil di dialog, sukses jadi toast. */
export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, destructive, onConfirm }: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function confirm() {
    startTransition(async () => {
      let result: Result;
      try {
        result = await onConfirm();
      } catch {
        // Mis. HTTP 429 dari rate limit atau koneksi putus: action tidak sempat mengembalikan hasil.
        return setError("Permintaan tidak bisa diproses. Tunggu sebentar lalu coba lagi.");
      }
      // Error yang terkait field (mis. dari validasi server) tetap ditampilkan di dialog.
      // Action yang diakhiri redirect tidak mengembalikan hasil.
      const message = result?.error ?? Object.values(result?.fieldErrors ?? {}).flat()[0];
      if (message) return setError(message);
      if (result?.success) toast.success(result.success);
      onOpenChange(false);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription asChild>
            <div>{description}</div>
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
          <Button
            onClick={confirm}
            disabled={pending}
            className={cn(destructive && "bg-destructive text-white hover:bg-destructive/90")}
          >
            {pending ? "Memproses…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
