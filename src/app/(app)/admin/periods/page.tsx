import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { db } from "@/lib/db";
import { listPeriods } from "@/lib/db/queries/periods";
import { requireRole } from "@/lib/viewer";
import { PeriodsView } from "./periods-view";

export const metadata: Metadata = { title: "Periode · KPI Plus" };

export default async function PeriodsPage() {
  await requireRole("admin");
  const rows = await listPeriods(db);
  return (
    <>
      <PageHeader
        title="Periode"
        description="Satu periode = satu tahun penilaian. Setelah ditutup, lembar terkunci dan hanya admin yang bisa membukanya kembali."
      />
      <PeriodsView rows={rows.map((r) => ({ ...r, sheets: r.sheets ?? 0 }))} />
    </>
  );
}
