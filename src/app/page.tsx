import { Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DemoPicker } from "@/components/demo-picker";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { getCompany } from "@/lib/company";

export const metadata: Metadata = {
  title: "KPI Plus · Penilaian kinerja pegawai tanpa spreadsheet",
  description: "Lembar KPI berbasis Balanced Scorecard dengan persetujuan berjenjang, skor otomatis, dan dashboard.",
};

const PAINS = [
  "Puluhan file Excel dikirim bolak-balik lewat email setiap periode.",
  "Rumus bobot dan capaian mudah tertimpa, skor akhir sulit dipercaya.",
  "Tidak jelas lembar siapa yang masih tertahan di atasan.",
];

/** Bingkai contoh tampilan. Angkanya contoh, jadi labelnya selalu terlihat. */
function Mock({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <figure className="overflow-hidden rounded-xl border bg-card">
      <figcaption className="flex items-center justify-between border-b px-4 py-2 text-xs text-muted-foreground">
        <span>{label}</span>
        <span>data contoh</span>
      </figcaption>
      <div className="p-4" aria-hidden>
        {children}
      </div>
    </figure>
  );
}

function SheetMock() {
  const rows = [
    ["Pertumbuhan kredit", "30", "112%"],
    ["Kepuasan nasabah", "25", "98%"],
    ["Waktu proses kredit", "25", "105%"],
    ["Jam pelatihan", "20", "120%"],
  ];
  return (
    <Mock label="Lembar KPI">
      <div className="grid gap-2 text-sm">
        {rows.map(([name, w, a]) => (
          <div key={name} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 rounded-md border px-3 py-2">
            <span className="truncate">{name}</span>
            <span className="text-xs text-muted-foreground tabular-nums">bobot {w}</span>
            <span className="w-12 text-right font-medium tabular-nums">{a}</span>
          </div>
        ))}
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2 rounded-md bg-primary/10 px-3 py-2.5">
          <span className="text-muted-foreground">Total bobot 100</span>
          <span className="font-semibold tabular-nums">
            108,35 <span className="font-normal text-muted-foreground">· Sangat Baik</span>
          </span>
        </div>
      </div>
    </Mock>
  );
}

function FlowMock() {
  const steps = ["Self assessment", "Atasan 1", "Atasan 2", "Selesai"];
  return (
    <Mock label="Alur persetujuan">
      <ol className="grid gap-3 text-sm">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-3">
            <span
              className={
                i < 2
                  ? "grid size-7 place-items-center rounded-full bg-primary text-primary-foreground"
                  : "grid size-7 place-items-center rounded-full border text-muted-foreground tabular-nums"
              }
            >
              {i < 2 ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={i < 2 ? "font-medium" : "text-muted-foreground"}>{s}</span>
            {i === 2 && <span className="ml-auto rounded-md bg-highlight/25 px-2 py-0.5 text-xs">menunggu 2 hari</span>}
          </li>
        ))}
      </ol>
    </Mock>
  );
}

function ChartMock() {
  const bars = [
    ["Kredit", 104],
    ["Dana", 97],
    ["Operasional", 110],
    ["SDM", 92],
  ] as const;
  return (
    <Mock label="Skor rata-rata per unit">
      <div className="grid gap-2.5 text-sm">
        {bars.map(([label, v]) => (
          <div key={label} className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-2">
            <span className="text-muted-foreground">{label}</span>
            <span className="h-2 rounded-sm bg-muted">
              <span className="block h-full rounded-sm bg-primary" style={{ width: `${(v / 120) * 100}%` }} />
            </span>
            <span className="text-right tabular-nums">{v}</span>
          </div>
        ))}
      </div>
    </Mock>
  );
}

async function CompanyName() {
  const c = await getCompany();
  return <>{c.name}</>;
}

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl gap-12 px-6 py-16 lg:grid-cols-[1.15fr_1fr] lg:items-start lg:py-24">
          <div className="grid gap-6">
            <p className="text-sm font-medium text-primary">
              Studi kasus:{" "}
              <Suspense fallback="Bank Sulistiyo">
                <CompanyName />
              </Suspense>
            </p>
            <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              Penilaian kinerja pegawai, tanpa kejar-kejaran file Excel
            </h1>
            <p className="max-w-xl text-lg text-muted-foreground">
              KPI Plus menyatukan lembar KPI, persetujuan atasan, dan rekap HR dalam satu alur. Skor dihitung dari
              Balanced Scorecard, jadi tidak ada rumus yang tertimpa.
            </p>
            <div className="grid max-w-xl gap-2 border-t pt-6">
              <h2 className="text-sm font-medium">Masalah yang diselesaikan</h2>
              <ul className="grid gap-2 text-sm text-muted-foreground">
                {PAINS.map((text) => (
                  <li key={text} className="flex gap-3">
                    <span aria-hidden className="mt-2 h-px w-3 shrink-0 bg-foreground/40" />
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <section aria-labelledby="try-title" className="grid gap-4 rounded-xl border bg-card p-6">
            <div className="grid gap-1">
              <h2 id="try-title" className="text-lg font-semibold">
                Coba sebagai salah satu peran
              </h2>
              <p className="text-sm text-muted-foreground">
                Pilih peran, email akun demonya terisi di halaman masuk. Password demo bisa diminta ke pembuat aplikasi
                lewat halaman{" "}
                <Link href="/about" className="font-medium text-primary underline underline-offset-2">
                  Tentang
                </Link>
                .
              </p>
            </div>
            <DemoPicker compact />
            <p className="text-xs text-muted-foreground">Admin bisa mengembalikan data demo ke kondisi awal kapan saja.</p>
          </section>
        </section>

        <section aria-labelledby="features-title" className="border-t bg-muted/30">
          <div className="mx-auto grid max-w-6xl gap-14 px-6 py-16 lg:py-24">
            <h2 id="features-title" className="sr-only">
              Fitur utama
            </h2>

            <article className="grid items-center gap-8 lg:grid-cols-[1fr_1.2fr]">
              <div className="grid gap-3">
                <h3 className="text-2xl font-semibold tracking-tight">Lembar KPI yang menghitung sendiri</h3>
                <p className="text-muted-foreground">
                  Pegawai mengisi realisasi dan bukti dukung. Capaian dibatasi 120%, lalu skor dan predikat dihitung
                  langsung. Total bobot harus tepat 100 sebelum lembar bisa dikirim.
                </p>
              </div>
              <SheetMock />
            </article>

            <div className="grid gap-10 border-t pt-14 md:grid-cols-2 md:gap-8">
              <article className="grid content-start gap-4">
                <div className="grid gap-2">
                  <h3 className="text-xl font-semibold tracking-tight">Persetujuan berjenjang yang tercatat</h3>
                  <p className="text-muted-foreground">
                    Atasan 1 dan 2 menyetujui atau mengembalikan dengan catatan per indikator. Setiap langkah masuk
                    riwayat, dan delegasi dipakai saat atasan cuti.
                  </p>
                </div>
                <FlowMock />
              </article>
              <article className="grid content-start gap-4">
                <div className="grid gap-2">
                  <h3 className="text-xl font-semibold tracking-tight">Dashboard dan export untuk HR</h3>
                  <p className="text-muted-foreground">
                    Progres per status, skor per unit, distribusi predikat, dan lembar yang tertahan. Rekap satu periode
                    bisa diunduh sebagai Excel.
                  </p>
                </div>
                <ChartMock />
              </article>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
