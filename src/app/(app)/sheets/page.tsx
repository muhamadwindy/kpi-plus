import { ChevronRight, FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { GradeBadge } from "@/components/grade-badge";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { db } from "@/lib/db";
import { EDITABLE_BY_EMPLOYEE } from "@/lib/domain/workflow";
import { formatRelative } from "@/lib/format";
import { listOwnSheets } from "@/lib/sheets/queries";
import { requireRole } from "@/lib/viewer";

export const metadata: Metadata = { title: "Lembar KPI Saya · KPI Plus" };

export default async function SheetsPage() {
  const { employee } = await requireRole("employee");
  const sheets = await listOwnSheets(db, employee!.id);

  return (
    <>
      <PageHeader title="Lembar KPI Saya" description="Isi realisasi dan bukti dukung, lalu submit ke atasan sebelum periode ditutup." />
      {sheets.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Belum ada lembar KPI"
          description="Lembar muncul di sini setelah admin mengirimkannya untuk periode berjalan."
        />
      ) : (
        <ul className="grid gap-3">
          {sheets.map((s) => {
            const todo = EDITABLE_BY_EMPLOYEE.includes(s.status) && s.period.status !== "CLOSED";
            return (
              <li key={s.id}>
                <Link
                  href={`/sheets/${s.id}`}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{s.period.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {s.position.name} · {s.items} indikator
                      {s.submittedAt && ` · disubmit ${formatRelative(s.submittedAt)}`}
                    </p>
                  </div>
                  <StatusBadge status={s.status} />
                  {s.score !== null && !todo ? (
                    <GradeBadge score={s.score} showScore />
                  ) : todo ? (
                    <span className="text-sm font-medium text-primary">Isi sekarang</span>
                  ) : null}
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
