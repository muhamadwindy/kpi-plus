import { Cog, Sprout, Users, Wallet } from "lucide-react";

const PERSPECTIVES = [
  { icon: Wallet, title: "Finansial", example: "Laba, pertumbuhan kredit, rasio biaya" },
  { icon: Users, title: "Nasabah", example: "Kepuasan, jumlah nasabah baru, keluhan" },
  { icon: Cog, title: "Proses Internal", example: "Waktu proses kredit, NPL, kepatuhan" },
  { icon: Sprout, title: "Pembelajaran & Pertumbuhan", example: "Jam pelatihan, sertifikasi, inovasi" },
];

const SMART = [
  ["S", "Specific", "jelas apa yang diukur"],
  ["M", "Measurable", "punya angka dan satuan"],
  ["A", "Achievable", "target masuk akal"],
  ["R", "Relevant", "selaras dengan tujuan unit"],
  ["T", "Time-bound", "berlaku satu periode"],
] as const;

/** Penjelasan singkat Balanced Scorecard dan SMART untuk halaman masuk. */
export function MethodPanel() {
  return (
    <div className="relative isolate grid content-center gap-10 overflow-hidden bg-primary px-6 py-12 text-primary-foreground sm:px-12 lg:py-16">
      <div
        aria-hidden
        className="absolute inset-0 -z-10 opacity-[0.07] [background-image:linear-gradient(currentColor_1px,transparent_1px),linear-gradient(90deg,currentColor_1px,transparent_1px)] [background-size:32px_32px]"
      />
      <div aria-hidden className="absolute -top-24 -right-24 -z-10 size-72 rounded-full bg-highlight/30 blur-3xl" />

      <section aria-labelledby="bsc-title" className="grid max-w-lg gap-5">
        <div className="grid gap-2">
          <h2 id="bsc-title" className="text-2xl font-semibold text-balance">
            Satu lembar, empat sudut pandang kinerja
          </h2>
          <p className="text-primary-foreground/80">
            Setiap indikator KPI masuk ke salah satu perspektif Balanced Scorecard, supaya kinerja tidak dinilai dari angka
            keuangan saja.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {PERSPECTIVES.map(({ icon: Icon, title, example }) => (
            <li key={title} className="flex gap-3 rounded-xl bg-primary-foreground/10 p-3 ring-1 ring-primary-foreground/15">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-highlight text-black">
                <Icon className="size-4.5" aria-hidden />
              </span>
              <span className="grid gap-0.5">
                <span className="font-medium">{title}</span>
                <span className="text-sm text-primary-foreground/75">{example}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="smart-title" className="grid max-w-lg gap-3">
        <h2 id="smart-title" className="font-semibold">
          Indikator yang baik itu SMART
        </h2>
        <dl className="grid gap-1.5 text-sm">
          {SMART.map(([letter, word, meaning]) => (
            <div key={letter} className="flex items-baseline gap-3">
              <dt className="flex w-32 shrink-0 items-baseline gap-2">
                <span aria-hidden className="w-4 text-lg font-bold text-highlight">
                  {letter}
                </span>
                <span className="font-medium">{word}</span>
              </dt>
              <dd className="text-primary-foreground/80">{meaning}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
