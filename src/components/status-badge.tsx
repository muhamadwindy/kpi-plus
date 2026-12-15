import { CheckCircle2, CircleDashed, Clock, Eye, PencilLine, Undo2 } from "lucide-react";
import { type SheetStatus, STATUS_LABEL } from "@/lib/domain/workflow";
import { cn } from "@/lib/utils";

// Satu sumber warna status lembar untuk semua halaman.
const STYLE: Record<SheetStatus, { className: string; icon: typeof Clock }> = {
  DRAFT: { className: "bg-muted text-muted-foreground", icon: CircleDashed },
  PREVIEW: { className: "bg-muted text-foreground ring-1 ring-inset ring-border", icon: Eye },
  SELF_ASSESSMENT: { className: "bg-grade-baik/12 text-foreground ring-1 ring-inset ring-grade-baik/40", icon: PencilLine },
  APPROVAL_1: { className: "bg-highlight/20 text-foreground ring-1 ring-inset ring-highlight/50", icon: Clock },
  APPROVAL_2: { className: "bg-highlight/20 text-foreground ring-1 ring-inset ring-highlight/50", icon: Clock },
  REJECTED: { className: "bg-destructive/12 text-destructive ring-1 ring-inset ring-destructive/30", icon: Undo2 },
  DONE: { className: "bg-primary text-primary-foreground", icon: CheckCircle2 },
};

export function StatusBadge({ status, className }: { status: SheetStatus; className?: string }) {
  const { className: tone, icon: Icon } = STYLE[status];
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", tone, className)}>
      <Icon className="size-3.5" aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}
