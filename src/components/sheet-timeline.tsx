import { CheckCircle2, FileStack, RotateCcw, Send, Undo2, UserCog, XCircle, type LucideIcon } from "lucide-react";
import type { HistoryAction } from "@/lib/db/enums";
import { STATUS_LABEL } from "@/lib/domain/workflow";
import type { SheetHistory } from "@/lib/sheets/queries";
import { cn } from "@/lib/utils";

const absolute = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

const ACTION: Record<HistoryAction, { label: string; icon: LucideIcon; tone: string }> = {
  GENERATE: { label: "Lembar dibuat", icon: FileStack, tone: "bg-muted text-muted-foreground" },
  BLAST: { label: "Dikirim ke pegawai", icon: Send, tone: "bg-muted text-muted-foreground" },
  SUBMIT: { label: "Disubmit", icon: Send, tone: "bg-grade-baik/15 text-foreground" },
  APPROVE: { label: "Disetujui", icon: CheckCircle2, tone: "bg-primary/15 text-primary" },
  REJECT: { label: "Dikembalikan", icon: XCircle, tone: "bg-destructive/15 text-destructive" },
  ROLLBACK: { label: "Workflow dimundurkan", icon: Undo2, tone: "bg-highlight/25 text-foreground" },
  CHANGE_APPROVER: { label: "Atasan diganti", icon: UserCog, tone: "bg-highlight/25 text-foreground" },
  RESET: { label: "Isian direset", icon: RotateCcw, tone: "bg-muted text-muted-foreground" },
  UNDO_RESET: { label: "Reset dibatalkan", icon: Undo2, tone: "bg-muted text-muted-foreground" },
};

/** Riwayat lembar: siapa, aksi apa, kapan, perpindahan status, dan catatannya. */
export function SheetTimeline({ history }: { history: SheetHistory }) {
  return (
    <section aria-labelledby="timeline-title" className="grid gap-3">
      <h2 id="timeline-title" className="font-semibold">
        Riwayat
      </h2>
      {history.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada riwayat.</p>
      ) : (
        <ol className="grid gap-0">
          {[...history].reverse().map((h, i, all) => {
            const { label, icon: Icon, tone } = ACTION[h.action];
            const moved = h.fromStatus !== null && h.fromStatus !== h.toStatus;
            return (
              <li key={h.id} className="relative flex gap-3 pb-5 last:pb-0">
                {i < all.length - 1 && <span aria-hidden className="absolute top-8 bottom-0 left-4 w-px bg-border" />}
                <span className={cn("relative flex size-8 shrink-0 items-center justify-center rounded-full", tone)}>
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 pt-1 text-sm">
                  <p>
                    <span className="font-medium">{label}</span>
                    {h.actor && <span className="text-muted-foreground"> oleh {h.actor.name}</span>}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    <time dateTime={h.createdAt.toISOString()}>{absolute.format(h.createdAt)}</time>
                    {moved && ` · ${STATUS_LABEL[h.fromStatus!]} → ${STATUS_LABEL[h.toStatus]}`}
                  </p>
                  {h.note && <p className="mt-1 rounded-md bg-muted px-3 py-2">{h.note}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
