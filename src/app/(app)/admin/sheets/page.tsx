import { CalendarRange } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { db } from "@/lib/db";
import { defaultPeriod, listPeriods } from "@/lib/db/queries/periods";
import { listPeriodSheets } from "@/lib/sheets/queries";
import { requireRole } from "@/lib/viewer";
import { SheetsView } from "./sheets-view";

export const metadata: Metadata = { title: "Monitoring Lembar · KPI Plus" };

export default async function AdminSheetsPage() {
  await requireRole("admin");
  const period = await defaultPeriod(db);

  const header = (
    <PageHeader
      title="Monitoring Lembar"
      description="Pantau semua lembar per periode. Buka lembar untuk memundurkan workflow atau mengganti atasan."
    />
  );
  if (!period) {
    return (
      <>
        {header}
        <EmptyState icon={CalendarRange} title="Belum ada periode" description="Buat periode di halaman Periode." />
      </>
    );
  }

  const periods = await listPeriods(db);
  const entries = await Promise.all(periods.map(async (p) => ({ period: { id: p.id }, sheets: await listPeriodSheets(db, p.id) })));
  return (
    <>
      {header}
      <SheetsView entries={entries} initialId={period.id} periods={periods.map((p) => ({ value: String(p.id), label: p.name }))} />
    </>
  );
}
