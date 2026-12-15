import { CalendarRange } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { defaultPeriod, listPeriods } from "@/lib/db/queries/periods";
import { approverOptions, listRoutes } from "@/lib/routes/server";
import { requireRole } from "@/lib/viewer";
import { RoutesView } from "./routes-view";

export const metadata: Metadata = { title: "Rute Approval · KPI Plus" };

export default async function RoutesPage() {
  await requireRole("admin");
  const period = await defaultPeriod(db);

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

  const [periods, options] = await Promise.all([listPeriods(db), approverOptions(db)]);
  const entries = await Promise.all(
    periods.map(async (p) => ({ period: { id: p.id, name: p.name, status: p.status }, rows: await listRoutes(db, p.id) })),
  );
  return (
    <>
      {header}
      <RoutesView
        entries={entries}
        initialId={period.id}
        periods={periods.map((p) => ({ value: String(p.id), label: p.name }))}
        approvers={options}
      />
    </>
  );
}
