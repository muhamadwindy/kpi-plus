import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SheetTimeline } from "@/components/sheet-timeline";
import { StatusBadge } from "@/components/status-badge";
import { db } from "@/lib/db";
import { isPeriodLocked } from "@/lib/domain/period";
import { previousStatus, STATUS_LABEL } from "@/lib/domain/workflow";
import { approverOptions } from "@/lib/routes/server";
import { formatRelative } from "@/lib/format";
import { sheetAccess } from "@/lib/sheets/access";
import { actingFor } from "@/lib/sheets/approve";
import { getSheetDetail, getSheetHistory } from "@/lib/sheets/queries";
import { requireRole } from "@/lib/viewer";
import { AdminPanel } from "./admin-panel";
import { ReviewPanel } from "./review-panel";

export const metadata: Metadata = { title: "Periksa Lembar KPI · KPI Plus" };

export default async function ApprovalPage({ params }: PageProps<"/approvals/[id]">) {
  const { employee, roles } = await requireRole("approver", "admin");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const sheet = await getSheetDetail(db, id);
  if (!sheet) notFound();
  const access = await sheetAccess(db, sheet, { employeeId: employee?.id ?? null, isAdmin: roles.isAdmin });
  // Pemilik membuka lembarnya sendiri lewat /sheets; atasan dan admin lewat halaman ini.
  if (access === null || access === "owner") notFound();

  const stageApproverId = sheet.status === "APPROVAL_1" ? sheet.approver1Id : sheet.status === "APPROVAL_2" ? sheet.approver2Id : null;
  const acting = employee ? await actingFor(db, employee.id) : [];
  const canDecide = stageApproverId !== null && acting.includes(stageApproverId) && !isPeriodLocked(sheet.period.status);
  const stage = sheet.status === "APPROVAL_2" ? "atasan 2" : "atasan 1";
  const onBehalfOf =
    canDecide && stageApproverId !== employee?.id ? (sheet.status === "APPROVAL_2" ? sheet.approver2 : sheet.approver1) : null;

  const history = await getSheetHistory(db, id);

  const locked = isPeriodLocked(sheet.period.status);
  const previous = previousStatus(sheet.status, { hasApprover2: sheet.approver2Id !== null });
  const adminPanel = roles.isAdmin && !locked && (
    <AdminPanel
      sheetId={sheet.id}
      employeeId={sheet.employeeId}
      approver1Id={sheet.approver1Id}
      approver2Id={sheet.approver2Id}
      rollbackTo={previous ? STATUS_LABEL[previous] : null}
      canChangeApprovers={sheet.status !== "DONE"}
      options={await approverOptions(db)}
    />
  );

  return (
    <div className="grid gap-6">
      <div>
        {access === "admin" ? (
          <Link href="/admin/sheets" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" aria-hidden /> Monitoring Lembar
          </Link>
        ) : (
          <Link href="/approvals" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" aria-hidden /> Persetujuan
          </Link>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{sheet.employee.name}</h1>
          <StatusBadge status={sheet.status} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {sheet.period.name} · {sheet.position} · {sheet.unit}
          {sheet.submittedAt && ` · disubmit ${formatRelative(sheet.submittedAt)}`}
        </p>
        <p className="mt-1 text-sm">
          Atasan 1: {sheet.approver1 ?? "—"} · Atasan 2: {sheet.approver2 ?? "tidak ada"}
        </p>
        {onBehalfOf && (
          <p className="mt-3 rounded-lg border border-highlight/50 bg-highlight/10 px-4 py-2 text-sm">
            Anda memeriksa sebagai {stage} atas nama <span className="font-medium">{onBehalfOf}</span> (delegasi).
          </p>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <ReviewPanel sheet={sheet} canDecide={canDecide} stage={stage} onBehalfOf={onBehalfOf} />
        <aside className="grid gap-6 lg:sticky lg:top-20 lg:self-start">
          {adminPanel}
          <SheetTimeline history={history} />
        </aside>
      </div>
    </div>
  );
}
