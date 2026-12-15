import { CalendarRange } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { defaultPeriod, getPeriod, listPeriods } from "@/lib/db/queries/periods";
import { getPreview } from "@/lib/sheets/generate";
import { requireRole } from "@/lib/viewer";
import { GenerateView } from "./generate-view";

export const metadata: Metadata = { title: "Generate & Blast · KPI Plus" };

export default async function GeneratePage({ searchParams }: PageProps<"/admin/generate">) {
  await requireRole("admin");
  const requested = Number((await searchParams).period);
  const period = (Number.isInteger(requested) && requested > 0 ? await getPeriod(db, requested) : null) ?? (await defaultPeriod(db));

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

  const [periods, data] = await Promise.all([listPeriods(db), getPreview(db, period.id)]);
  return (
    <>
      {header}
      <GenerateView
        period={{ id: period.id, name: period.name, status: period.status }}
        periods={periods.map((p) => ({ value: String(p.id), label: p.name }))}
        data={data}
      />
    </>
  );
}
