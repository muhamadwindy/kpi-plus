import { ACHIEVEMENT_CAP, type GradeKey, gradeOf } from "@/lib/domain/scoring";

const MESSAGE: Record<GradeKey, string> = {
  istimewa: "Luar biasa, target terlampaui jauh!",
  "sangat-baik": "Target terlampaui!",
  baik: "Sedikit lagi menuju target.",
  cukup: "Masih ada ruang untuk naik.",
  kurang: "Ayo kejar targetnya.",
};

/** Cincin capaian skor (skala 0–120) dengan pesan sesuai predikat. */
export function ScoreRing({ score, size = 132 }: { score: number | null; size?: number }) {
  const stroke = 12;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const ratio = score === null ? 0 : Math.min(Math.max(score, 0), ACHIEVEMENT_CAP) / ACHIEVEMENT_CAP;
  const grade = score === null ? null : gradeOf(score);
  // Penanda skor 100 (target) di lingkaran.
  const targetAngle = (100 / ACHIEVEMENT_CAP) * 2 * Math.PI - Math.PI / 2;

  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={score === null ? "Skor belum tersedia" : `Skor ${score.toFixed(2)} dari skala 120`}
        className="shrink-0"
      >
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={grade ? `var(--grade-${grade.key})` : "var(--muted)"}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${ratio * circumference} ${circumference}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="transition-[stroke-dasharray] duration-700"
        />
        <circle
          cx={size / 2 + r * Math.cos(targetAngle)}
          cy={size / 2 + r * Math.sin(targetAngle)}
          r={3}
          fill="var(--foreground)"
          opacity={0.6}
        />
        <text x="50%" y="48%" textAnchor="middle" dominantBaseline="middle" className="fill-foreground text-2xl font-semibold tabular-nums">
          {score === null ? "—" : score.toFixed(1)}
        </text>
        <text x="50%" y="66%" textAnchor="middle" dominantBaseline="middle" className="fill-muted-foreground text-[11px]">
          {grade?.label ?? "belum dinilai"}
        </text>
      </svg>
      {grade && <p className="max-w-48 font-medium">{MESSAGE[grade.key]}</p>}
    </div>
  );
}
