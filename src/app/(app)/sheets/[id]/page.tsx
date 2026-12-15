import { ArrowLeft, CircleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CelebrateOnMount } from "@/components/celebrate-on-mount";
import { GradeBadge } from "@/components/grade-badge";
import { SheetTimeline } from "@/components/sheet-timeline";
import { StatusBadge } from "@/components/status-badge";
import { db } from "@/lib/db";
import { isPeriodLocked } from "@/lib/domain/period";
import { EDITABLE_BY_EMPLOYEE } from "@/lib/domain/workflow";
import { formatDate, formatRelative } from "@/lib/format";
import { getSheetDetail, getSheetHistory } from "@/lib/sheets/queries";
import { requireRole } from "@/lib/viewer";
import { SheetForm } from "./sheet-form";

export const metadata: Metadata = { title: "Lembar KPI · KPI Plus" };

export default async function SheetPage({ params }: PageProps<"/sheets/[id]">) {
  const { employee } = await requireRole("employee");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const sheet = await getSheetDetail(db, id);
  // Halaman ini khusus pemilik; atasan memeriksa lembar lewat menu Persetujuan.
  if (!sheet || sheet.employeeId !== employee!.id) notFound();

  const editable = EDITABLE_BY_EMPLOYEE.includes(sheet.status) && !isPeriodLocked(sheet.period.status);
  // Form dibuat ulang setiap data di server berubah (simpan, reset, unggah bukti), bukan saat pengguna mengetik.
  const version = JSON.stringify([sheet.status, sheet.canUndo, sheet.items.map((i) => [i.id, i.weight, i.actual, i.hasEvidence])]);

  return (
    <div className="grid gap-6">
      {sheet.status === "DONE" && (sheet.score ?? 0) >= 100 && <CelebrateOnMount id={`sheet-${sheet.id}`} />}
      <div>
        <Link href="/sheets" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Lembar KPI saya
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{sheet.period.name}</h1>
          <StatusBadge status={sheet.status} />
          {sheet.gradeLabel && sheet.score !== null && !editable && <GradeBadge score={sheet.score} showScore />}
        </div>
        <dl className="mt-3 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-muted-foreground">Jabatan</dt>
            <dd>
              {sheet.position} · {sheet.unit}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Atasan 1</dt>
            <dd>{sheet.approver1 ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Atasan 2</dt>
            <dd>{sheet.approver2 ?? "Tidak ada"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Batas pengisian</dt>
            <dd>{formatDate(sheet.period.closeDate)}</dd>
          </div>
        </dl>
      </div>

      {sheet.rejection && (
        <div role="alert" className="flex gap-3 rounded-lg border border-destructive/40 bg-destructive/8 px-4 py-3 text-sm">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
          <div>
            <p className="font-medium">
              Dikembalikan {sheet.rejection.by ? `oleh ${sheet.rejection.by}` : ""} {formatRelative(sheet.rejection.at)}
            </p>
            {sheet.rejection.note && <p className="mt-1">{sheet.rejection.note}</p>}
            <p className="mt-1 text-muted-foreground">Perbaiki isian yang diminta, lalu submit ulang. Lembar akan diperiksa lagi mulai dari atasan 1.</p>
          </div>
        </div>
      )}

      <SheetForm key={version} sheet={sheet} editable={editable} />

      <div className="max-w-2xl">
        <SheetTimeline history={await getSheetHistory(db, sheet.id)} />
      </div>
    </div>
  );
}
