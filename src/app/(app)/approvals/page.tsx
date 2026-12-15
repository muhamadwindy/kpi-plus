import { ChevronRight, Inbox } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { GradeBadge } from "@/components/grade-badge";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { db } from "@/lib/db";
import { formatRelative } from "@/lib/format";
import { type ApprovalRow, listApprovals } from "@/lib/sheets/queries";
import { requireRole } from "@/lib/viewer";

export const metadata: Metadata = { title: "Persetujuan · KPI Plus" };

function SheetRow({ s }: { s: ApprovalRow }) {
  return (
    <li>
      <Link
        href={`/approvals/${s.id}`}
        className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <div className="min-w-0 flex-1">
          <p className="font-medium">{s.name}</p>
          <p className="text-sm text-muted-foreground">
            {s.position} · {s.period}
            {s.submittedAt && ` · disubmit ${formatRelative(s.submittedAt)}`}
          </p>
        </div>
        {s.onBehalf && <Badge variant="warning">Delegasi</Badge>}
        <StatusBadge status={s.status} />
        {s.score !== null && <GradeBadge score={s.score} showScore />}
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

export default async function ApprovalsPage() {
  const { employee } = await requireRole("approver");
  const { waiting, team: all } = await listApprovals(db, employee!.id);
  const waitingIds = new Set(waiting.map((s) => s.id));
  const team = all.filter((s) => !waitingIds.has(s.id));

  return (
    <>
      <PageHeader title="Persetujuan" description="Periksa realisasi dan bukti dukung, lalu setujui atau kembalikan dengan catatan." />
      <div className="grid gap-8">
        <section aria-labelledby="waiting-title" className="grid gap-3">
          <h2 id="waiting-title" className="font-semibold">
            Menunggu keputusan Anda <span className="font-normal text-muted-foreground">({waiting.length})</span>
          </h2>
          {waiting.length === 0 ? (
            <EmptyState icon={Inbox} title="Tidak ada antrean" description="Lembar yang disubmit tim Anda akan muncul di sini." />
          ) : (
            <ul className="grid gap-3">
              {waiting.map((s) => (
                <SheetRow key={s.id} s={s} />
              ))}
            </ul>
          )}
        </section>

        {team.length > 0 && (
          <section aria-labelledby="team-title" className="grid gap-3">
            <h2 id="team-title" className="font-semibold">
              Lembar tim lainnya <span className="font-normal text-muted-foreground">({team.length})</span>
            </h2>
            <ul className="grid gap-3">
              {team.map((s) => (
                <SheetRow key={s.id} s={s} />
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
