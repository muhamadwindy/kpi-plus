import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { db } from "@/lib/db";
import { isRouteApprover } from "@/lib/db/queries/viewer";
import { isActiveOn, todayJakarta } from "@/lib/domain/delegation";
import { listDelegations } from "@/lib/delegations/server";
import { approverOptions } from "@/lib/routes/server";
import { requireRole } from "@/lib/viewer";
import { DelegationsView } from "./delegations-view";

export const metadata: Metadata = { title: "Delegasi · KPI Plus" };

export default async function DelegationsPage() {
  const { employee, roles } = await requireRole("admin", "approver");
  const isAdmin = roles.isAdmin;
  const canCreate = isAdmin || (employee ? await isRouteApprover(employee.id) : false);

  const [rows, people] = await Promise.all([listDelegations(db, isAdmin ? undefined : employee?.id), approverOptions(db)]);
  const today = todayJakarta();

  return (
    <>
      <PageHeader
        title="Delegasi"
        description="Tunjuk pengganti sementara untuk menyetujui lembar bawahan selama Anda berhalangan."
      />
      <DelegationsView
        isAdmin={isAdmin}
        canCreate={canCreate}
        selfId={employee?.id ?? null}
        people={people}
        today={today}
        rows={rows.map((r) => ({
          ...r,
          state: isActiveOn(r, today) ? "active" : r.startDate > today ? "upcoming" : "ended",
        }))}
      />
    </>
  );
}
