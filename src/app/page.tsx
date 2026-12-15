import { Check, Clock3, FileSpreadsheet, ShieldCheck, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DemoPicker } from "@/components/demo-picker";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { getCompany } from "@/lib/company";

export const metadata: Metadata = {
  title: "KPI Plus · Penilaian kinerja pegawai tanpa spreadsheet",
  description: "Lembar KPI berbasis Balanced Scorecard dengan persetujuan berjenjang, skor otomatis, dan dashboard.",
};

const PAINS = [
  { icon: FileSpreadsheet, text: "Puluhan file Excel dikirim bolak-balik lewat email setiap periode." },
  { icon: TriangleAlert, text: "Rumus bobot dan capaian mudah tertimpa, skor akhir sulit dipercaya." },
  { icon: Clock3, text: "Tidak jelas lembar siapa yang masih tertahan di atasan." },
];

function Mock({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <figure className="overflow-hidden rounded-xl border bg-card shadow-sm" aria-label={label}>
      <div className="flex items-center gap-1.5 border-b bg-muted/50 px-3 py-2" aria-hidden>
        <span className="size-2 rounded-full bg-border" />
        <span className="size-2 rounded-full bg-border" />
        <span className="size-2 rounded-full bg-border" />
      </div>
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
    <Mock label="Contoh lembar KPI">
      <div className="grid gap-2 text-sm">
        {rows.map(([name, w, a]) => (
          <div key={name} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 rounded-md border px-3 py-2">
            <span className="truncate">{name}</span>
            <span className="text-xs text-muted-foreground tabular-nums">bobot {w}</span>
            <span className="font-medium tabular-nums">{a}</span>
          </div>
        ))}
        <div className="mt-1 flex items-center justify-between rounded-md bg-primary/10 px-3 py-2 font-medium">
          <span>Total bobot 100 · Skor</span>
          <span className="tabular-nums">108,35 · Sangat Baik</span>
        </div>
      </div>
    </Mock>
  );
}

function FlowMock() {
  const steps = ["Self assessment", "Atasan 1", "Atasan 2", "Selesai"];
  return (
    <Mock label="Contoh alur persetujuan">
      <ol className="grid gap-3 text-sm">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-3">
            <span
              className={
                i < 2
                  ? "grid size-7 place-items-center rounded-full bg-primary text-primary-foreground"
                  : "grid size-7 place-items-center rounded-full border text-muted-foreground"
              }
            >
              {i < 2 ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={i < 2 ? "font-medium" : "text-muted-foreground"}>{s}</span>
            {i === 2 && <span className="ml-auto rounded-full bg-highlight/25 px-2 py-0.5 text-xs">menunggu 2 hari</span>}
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
    <Mock label="Contoh dashboard">
      <div className="grid gap-2.5 text-sm">
        {bars.map(([label, v]) => (
          <div key={label} className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-2">
            <span className="text-muted-foreground">{label}</span>
            <span className="h-2.5 rounded-full bg-muted">
              <span className="block h-full rounded-full bg-primary" style={{ width: `${(v / 120) * 100}%` }} />
            </span>
            <span className="text-right tabular-nums">{v}</span>
          </div>
        ))}
      </div>
    </Mock>
  );
}

const FEATURES = [
  {
    title: "Lembar KPI yang menghitung sendiri",
    body: "Pegawai mengisi realisasi dan bukti dukung. Bobot, capaian (dibatasi 120%), skor, dan predikat dihitung langsung, dengan aturan bobot yang tidak bisa dilanggar.",
    mock: <SheetMock />,
  },
  {
    title: "Persetujuan berjenjang yang tercatat",
    body: "Atasan 1 dan 2 menyetujui atau mengembalikan dengan catatan per indikator. Setiap langkah tercatat di riwayat, dan delegasi dipakai saat atasan cuti.",
    mock: <FlowMock />,
  },
  {
    title: "Dashboard dan export untuk HR",
    body: "Progres per status, skor per unit, distribusi predikat, dan lembar yang tertahan. Rekap satu periode bisa diunduh sebagai Excel.",
    mock: <ChartMock />,
  },
];

async function CompanyName() {
  const c = await getCompany();
  return <>{c.name}</>;
}

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl gap-10 px-6 py-16 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:py-24">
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
              KPI Plus menyatukan lembar KPI, persetujuan atasan, dan rekap HR dalam satu alur. Skor dihitung otomatis dari
              Balanced Scorecard, jadi tidak ada lagi rumus yang tertimpa.
            </p>
            <ul className="grid gap-3">
              {PAINS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex gap-3 text-sm">
                  <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span>
                    <span className="sr-only">Masalah: </span>
                    {text}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <section aria-labelledby="try-title" className="grid gap-4 rounded-2xl border bg-card p-6 shadow-sm">
            <div className="grid gap-1">
              <h2 id="try-title" className="text-lg font-semibold">
                Coba langsung, tanpa daftar
              </h2>
              <p className="text-sm text-muted-foreground">Pilih peran. Anda masuk ke akun demo dengan data yang sudah terisi.</p>
            </div>
            <DemoPicker compact />
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5" aria-hidden /> Admin bisa mengembalikan data demo ke kondisi awal kapan saja.
            </p>
          </section>
        </section>

        <section aria-labelledby="features-title" className="border-t bg-muted/30">
          <div className="mx-auto grid max-w-6xl gap-16 px-6 py-16 lg:py-24">
            <h2 id="features-title" className="sr-only">
              Fitur utama
            </h2>
            {FEATURES.map((f, i) => (
              <article key={f.title} className="grid items-center gap-8 lg:grid-cols-2">
                <div className={i % 2 ? "grid gap-3 lg:order-2" : "grid gap-3"}>
                  <h3 className="text-2xl font-semibold tracking-tight">{f.title}</h3>
                  <p className="text-muted-foreground">{f.body}</p>
                </div>
                {f.mock}
              </article>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
