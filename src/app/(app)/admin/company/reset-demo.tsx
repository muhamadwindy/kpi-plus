"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { resetDemoAction } from "./reset-actions";

export function ResetDemoCard() {
  const [open, setOpen] = useState(false);
  return (
    <Card className="max-w-3xl border-destructive/40">
      <CardHeader>
        <CardTitle>Reset data demo</CardTitle>
        <CardDescription>
          Hapus semua data lalu isi ulang dengan data demo awal. Berjalan otomatis setiap hari pukul 00.00 WIB.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" className="text-destructive" onClick={() => setOpen(true)}>
          <RotateCcw aria-hidden /> Reset sekarang
        </Button>
      </CardContent>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        destructive
        title="Reset semua data demo?"
        description={
          <>
            Semua lembar, perubahan data master, notifikasi, dan profil perusahaan kembali ke kondisi awal. Semua pengguna,
            termasuk Anda, akan keluar dan perlu masuk lagi.
          </>
        }
        confirmLabel="Ya, reset"
        onConfirm={resetDemoAction}
      />
    </Card>
  );
}
