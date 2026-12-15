import { Award } from "lucide-react";
import { type GradeKey, gradeByLabel, gradeOf } from "@/lib/domain/scoring";
import { cn } from "@/lib/utils";

// Kelas ditulis lengkap agar Tailwind bisa mendeteksinya (tidak dirangkai dinamis).
// Teks tetap warna netral supaya kontras terjaga; warna predikat ada di latar, garis, dan titik.
const TONE: Record<GradeKey, { badge: string; dot: string }> = {
  istimewa: { badge: "bg-grade-istimewa text-black ring-grade-istimewa", dot: "" },
  "sangat-baik": { badge: "bg-grade-sangat-baik/12 ring-grade-sangat-baik/45", dot: "bg-grade-sangat-baik" },
  baik: { badge: "bg-grade-baik/12 ring-grade-baik/45", dot: "bg-grade-baik" },
  cukup: { badge: "bg-grade-cukup/15 ring-grade-cukup/50", dot: "bg-grade-cukup" },
  kurang: { badge: "bg-grade-kurang/12 ring-grade-kurang/45", dot: "bg-grade-kurang" },
};

type Props = { className?: string; showScore?: boolean } & ({ score: number; label?: never } | { label: string; score?: never });

/** Predikat skor dengan warna khasnya. Terima skor (dihitung) atau label yang tersimpan. */
export function GradeBadge({ className, showScore, ...props }: Props) {
  const grade = props.score !== undefined ? gradeOf(props.score) : gradeByLabel(props.label);
  if (!grade) return <span className="text-muted-foreground">—</span>;
  const tone = TONE[grade.key];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset",
        tone.badge,
        className,
      )}
    >
      {grade.key === "istimewa" ? (
        <Award className="size-3.5" aria-hidden />
      ) : (
        <span aria-hidden className={cn("size-2 rounded-full", tone.dot)} />
      )}
      {grade.label}
      {showScore && props.score !== undefined && <span className="font-normal tabular-nums">· {props.score.toFixed(2)}</span>}
    </span>
  );
}
