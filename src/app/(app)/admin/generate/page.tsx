import { CalendarRange } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { defaultPeriod, listPeriods } from "@/lib/db/queries/periods";
import { getPreview } from "@/lib/sheets/generate";
import { requireRole } from "@/lib/viewer";
import { GenerateView } from "./generate-view";

export const metadata: Metadata = { title: "Generate & Blast · KPI Plus" };

export default async function GeneratePage() {
  await requireRole("admin");
  const period = await defaultPeriod(db);

  const header = (
    <PageHeader
      title="Generate & Blast"
      description="Buat lembar KPI dari data master, periksa di preview, lalu kirim ke semua pegawai sekaligus."
    />
  );

  if (!period) {
    return (
      <>
        {header}
        <EmptyState
          icon={CalendarRange}
          title="Belum ada periode"
          description="Buat periode dan susun rute approval terlebih dahulu."
          action={
            <Button asChild>
              <Link href="/admin/periods">Ke halaman Periode</Link>
            </Button>
          }
        />
      </>
    );
  }

  const periods = await listPeriods(db);
  const entries = await Promise.all(
    periods.map(async (p) => ({ period: { id: p.id, name: p.name, status: p.status }, data: await getPreview(db, p.id) })),
  );
  return (
    <>
      {header}
      <GenerateView entries={entries} initialId={period.id} periods={periods.map((p) => ({ value: String(p.id), label: p.name }))} />
    </>
  );
}
