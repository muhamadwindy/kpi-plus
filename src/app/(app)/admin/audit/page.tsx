import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { db } from "@/lib/db";
import { listAudit } from "@/lib/db/queries/audit";
import { requireRole } from "@/lib/viewer";
import { AuditView } from "./audit-view";

export const metadata: Metadata = { title: "Audit Log · KPI Plus" };

export default async function AuditPage() {
  await requireRole("admin");
  const rows = await listAudit(db);
  return (
    <>
      <PageHeader
        title="Audit Log"
        description="Perubahan data master dan aksi admin, termasuk nilai sebelum dan sesudahnya. Menampilkan 500 entri terbaru."
      />
      <AuditView rows={rows} />
    </>
  );
}
