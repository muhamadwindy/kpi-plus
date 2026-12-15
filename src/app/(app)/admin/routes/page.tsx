import { CalendarRange } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { defaultPeriod, getPeriod, listPeriods } from "@/lib/db/queries/periods";
import { approverOptions, listRoutes } from "@/lib/routes/server";
import { requireRole } from "@/lib/viewer";
import { RoutesView } from "./routes-view";

export const metadata: Metadata = { title: "Rute Approval · KPI Plus" };

export default async function RoutesPage({ searchParams }: PageProps<"/admin/routes">) {
  await requireRole("admin");
  const requested = Number((await searchParams).period);
  const period = (Number.isInteger(requested) && requested > 0 ? await getPeriod(db, requested) : null) ?? (await defaultPeriod(db));

  const header = (
    <PageHeader
      title="Rute Approval"
      description="Atasan 1 dan 2 untuk setiap pegawai per periode. Isi otomatis dari struktur organisasi, lalu sesuaikan bila perlu."
    />
  );

  if (!period) {
    return (
      <>
        {header}
        <EmptyState
          icon={CalendarRange}
          title="Belum ada periode"
          description="Rute approval disusun per periode. Buat periode terlebih dahulu."
          action={
            <Button asChild>
              <Link href="/admin/periods">Ke halaman Periode</Link>
            </Button>
          }
        />
      </>
    );
  }

  const [periods, rows, options] = await Promise.all([listPeriods(db), listRoutes(db, period.id), approverOptions(db)]);
  return (
    <>
      {header}
      <RoutesView
        period={{ id: period.id, name: period.name, status: period.status }}
        periods={periods.map((p) => ({ value: String(p.id), label: p.name }))}
        rows={rows}
        approvers={options}
      />
    </>
  );
}
