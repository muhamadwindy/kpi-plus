import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { DemoPicker } from "@/components/demo-picker";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { getCompany } from "@/lib/company";
import { ACHIEVEMENT_CAP, GRADES } from "@/lib/domain/scoring";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "KPI Plus · Penilaian kinerja pegawai tanpa spreadsheet",
  description: "Lembar KPI berbasis Balanced Scorecard dengan persetujuan berjenjang, skor otomatis, dan dashboard.",
};

const PAINS = [
  "Puluhan file Excel dikirim bolak-balik lewat email setiap periode.",
  "Rumus bobot dan capaian tertimpa, skor akhir sulit dipercaya.",
  "Tidak jelas lembar siapa yang masih tertahan di atasan.",
];

const JOURNEY = [
  { role: "Admin", does: "Menyiapkan periode, rute approval, dan data master, lalu generate dan mengirim lembar ke semua pegawai." },
  { role: "Pegawai", does: "Mengisi realisasi dan bukti dukung, mengatur bobot (total tepat 100), lalu submit." },
  { role: "Atasan 1", does: "Memeriksa tiap indikator, memberi catatan, lalu menyetujui atau mengembalikan." },
  { role: "Atasan 2", does: "Persetujuan akhir. Setelah disetujui, lembar selesai dan skornya masuk dashboard." },
];

const STACK = [
  ["Next.js 16", "App Router, Server Actions, Cache Components"],
  ["PostgreSQL + Prisma 7", "Neon, migrasi SQL yang di-commit"],
  ["Better Auth", "Login email, reset password, rate limit"],
  ["Tailwind CSS 4", "Tema terang dan gelap, warna brand dari profil perusahaan"],
  ["Recharts + ExcelJS", "Grafik dashboard dan export rekap"],
  ["Vitest + Playwright", "Test unit dengan PGlite, test E2E per peran"],
];

/**
 * Motif halaman: coretan stabilo, seperti atasan menandai lembar penilaian.
 * Warnanya hanya di bawah baris teks, jadi kontras huruf tetap terhadap latar.
 */
function Mark({ children }: { children: React.ReactNode }) {
  return (
    <span className="bg-[linear-gradient(transparent_68%,color-mix(in_oklch,var(--highlight)_75%,transparent)_68%)] box-decoration-clone px-1">
      {children}
    </span>
  );
}

/** Screenshot asli aplikasi; versi gelap dipakai saat tema gelap. */
function Screen({ name, alt, className, priority }: { name: string; alt: string; className?: string; priority?: boolean }) {
  const common = { width: 1500, height: 960, priority, sizes: "(min-width: 1024px) 60vw, 100vw" };
  return (
    <div className={cn("overflow-hidden rounded-xl border bg-card shadow-2xl shadow-black/20", className)}>
      <Image src={`/screens/${name}-wm-light.jpg`} alt={alt} className="block dark:hidden" {...common} />
      <Image src={`/screens/${name}-wm-dark.jpg`} alt={alt} className="hidden dark:block" {...common} />
    </div>
  );
}

async function CompanyName() {
  const c = await getCompany();
  return <>{c.name}</>;
}

async function SourceLinks() {
  const c = await getCompany();
  return (
    <div className="flex flex-wrap gap-3">
      {c.githubUrl && (
        <Button asChild>
          <a href={c.githubUrl} target="_blank" rel="noreferrer">
            Buka GitHub pembuat
          </a>
        </Button>
      )}
      <Button asChild variant="outline">
        <Link href="/about">Tentang aplikasi dan pembuatnya</Link>
      </Button>
    </div>
  );
}

/** Nama pembuat di footer, dari profil perusahaan (sama seperti kredit di sidebar aplikasi). */
async function FooterCredit() {
  const c = await getCompany();
  if (!c.ownerName) return null;
  const href = c.portfolioUrl ?? c.githubUrl;
  return (
    <span>
      Dibuat oleh{" "}
      {href ? (
        <a href={href} target="_blank" rel="noreferrer" className="font-medium text-foreground underline-offset-2 hover:underline">
          {c.ownerName}
        </a>
      ) : (
        <span className="font-medium text-foreground">{c.ownerName}</span>
      )}
    </span>
  );
}

/** Skala predikat dari aturan skor yang sama dengan aplikasi (lib/domain/scoring). */
function GradeScale() {
  const bands = [...GRADES].reverse().map((g, i, all) => {
    const from = Math.max(g.min, 0);
    const to = all[i + 1]?.min ?? ACHIEVEMENT_CAP;
    return { ...g, from, to };
  });
  // Segmen dibuat sama lebar supaya tiap predikat terbaca; rentang angkanya ditulis di dalam segmen.
  return (
    <figure className="grid gap-3">
      <ol className="grid grid-cols-5 gap-1 overflow-hidden rounded-lg">
        {bands.map((b) => (
          <li
            key={b.key}
            className="grid content-center gap-0.5 px-2 py-3 text-center text-black"
            style={{ background: `var(--grade-${b.key})` }}
          >
            <span className="text-xs font-semibold sm:text-sm">{b.label}</span>
            <span className="text-xs tabular-nums opacity-80">{b.from === 0 ? `< ${b.to}` : b.to === ACHIEVEMENT_CAP ? `≥ ${b.from}` : `${b.from}–${b.to - 1}`}</span>
          </li>
        ))}
      </ol>
      <figcaption className="text-xs text-muted-foreground">
        Predikat dari skor lembar (skala 0 sampai {ACHIEVEMENT_CAP}, target 100).
      </figcaption>
    </figure>
  );
}

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        {/* Hero berwarna brand: fokusnya screenshot asli yang menjorok ke section berikut. */}
        <section className="bg-primary text-primary-foreground">
          <div className="mx-auto grid max-w-6xl gap-10 px-6 pt-16 lg:pt-24">
            <div className="grid max-w-3xl gap-6">
              <p className="text-sm font-medium opacity-80">
                Studi kasus:{" "}
                <Suspense fallback={<span className="inline-block h-4 w-32 animate-pulse rounded bg-primary-foreground/25 align-middle" />}>
                  <CompanyName />
                </Suspense>
              </p>
              <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-6xl lg:text-7xl">
                Penilaian kinerja pegawai, tanpa kejar-kejaran <Mark>file Excel</Mark>
              </h1>
              <p className="max-w-2xl text-lg opacity-85">
                Lembar KPI, persetujuan atasan, dan rekap HR dalam satu alur. Skor dihitung dari Balanced Scorecard, jadi
                tidak ada rumus yang tertimpa.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg" className="bg-primary-foreground text-primary hover:bg-primary-foreground/90">
                  <a href="#coba">Pilih akun demo</a>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                >
                  <a href="#alur">Lihat alur penilaian</a>
                </Button>
              </div>
            </div>

            <div className="relative -mb-32 sm:-mb-48 lg:-mb-64">
              <Screen name="dashboard" alt="Dashboard admin KPI Plus: papan apresiasi pegawai dan unit dengan skor tertinggi" priority />
              {/* Gambar kedua miring menumpuk di sudut: memberi kedalaman dan menunjukkan sisi atasan. */}
              <Screen
                name="approval"
                alt="Halaman persetujuan atasan dengan skor per indikator dan riwayat"
                className="absolute -right-4 -bottom-10 hidden w-[42%] rotate-2 lg:block"
              />
            </div>
          </div>
        </section>

        <section aria-labelledby="pain-title" className="pt-44 sm:pt-60 lg:pt-80">
          <div className="reveal mx-auto grid max-w-6xl gap-6 px-6 pb-16 md:grid-cols-[16rem_1fr] md:gap-12">
            <h2 id="pain-title" className="text-xl font-semibold tracking-tight">
              Yang dicoret dari proses lama
            </h2>
            <ul className="grid gap-3 sm:grid-cols-3 sm:gap-8">
              {PAINS.map((text) => (
                <li
                  key={text}
                  className="text-muted-foreground line-through decoration-highlight/70 decoration-2 [text-decoration-skip-ink:none]"
                >
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="alur" aria-labelledby="journey-title" className="scroll-mt-4 border-t bg-muted/40">
          <div className="mx-auto grid max-w-6xl gap-12 px-6 py-16 lg:py-24">
            <div className="reveal grid max-w-2xl gap-3">
              <h2 id="journey-title" className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                Satu lembar, <Mark>empat peran</Mark>
              </h2>
              <p className="text-muted-foreground">
                Status lembar berpindah sesuai siapa yang sedang memegangnya. Setiap perpindahan tercatat di riwayat dan
                mengirim notifikasi ke peran berikutnya.
              </p>
            </div>

            <ol className="reveal grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0">
              {JOURNEY.map((j, i) => (
                <li key={j.role} className="relative grid content-start gap-2 lg:pr-6">
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground tabular-nums">
                      {i + 1}
                    </span>
                    {i < JOURNEY.length - 1 && <span aria-hidden className="hidden h-px flex-1 bg-border lg:block" />}
                  </div>
                  <h3 className="mt-2 font-semibold">{j.role}</h3>
                  <p className="text-sm text-muted-foreground">{j.does}</p>
                </li>
              ))}
            </ol>

            <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr] lg:items-end">
              <figure className="reveal grid gap-3">
                <Screen name="sheet" alt="Lembar KPI pegawai: target, bobot, realisasi, dan unggah bukti per indikator" />
                <figcaption className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">Pegawai.</span> Bobot 5 sampai 40 per indikator, total
                  harus 100 sebelum bisa submit.
                </figcaption>
              </figure>
              <figure className="reveal grid gap-3 lg:-mb-6">
                <Screen name="approval" alt="Halaman persetujuan atasan dengan capaian, skor, dan riwayat lembar" />
                <figcaption className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">Atasan.</span> Capaian dan skor tiap indikator sudah
                  terhitung. Catatan per indikator ikut terkirim saat lembar dikembalikan.
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        <section aria-labelledby="score-title" className="border-t">
          <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 lg:grid-cols-[1fr_1.3fr] lg:gap-16 lg:py-24">
            <div className="reveal grid content-start gap-4">
              <h2 id="score-title" className="text-3xl font-semibold tracking-tight text-balance">
                Aturan skor yang tidak bisa <Mark>tertimpa</Mark>
              </h2>
              <p className="text-muted-foreground">
                Rumus tinggal di server, bukan di sel spreadsheet. Pegawai dan atasan melihat angka yang sama.
              </p>
            </div>
            <div className="reveal grid gap-8">
              <dl className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1 rounded-xl border p-4">
                  <dt className="text-sm text-muted-foreground">Capaian per indikator</dt>
                  <dd className="font-medium">Realisasi dibagi target, dibalik bila makin rendah makin baik. Maksimal {ACHIEVEMENT_CAP}%.</dd>
                </div>
                <div className="grid gap-1 rounded-xl border p-4">
                  <dt className="text-sm text-muted-foreground">Skor lembar</dt>
                  <dd className="font-medium">Jumlah capaian dikali bobot. Total bobot selalu 100.</dd>
                </div>
              </dl>
              <GradeScale />
            </div>
          </div>
        </section>

        <section id="coba" aria-labelledby="try-title" className="scroll-mt-4 bg-primary text-primary-foreground">
          <div className="reveal mx-auto grid max-w-6xl gap-6 px-6 py-16">
            <div className="grid max-w-2xl gap-2">
              <h2 id="try-title" className="text-3xl font-semibold tracking-tight">
                Coba sebagai salah satu peran
              </h2>
              <p className="opacity-90">
                Pilih peran, email akun demonya terisi di halaman masuk. Password demo bisa diminta ke pembuat aplikasi
                lewat halaman{" "}
                <Link href="/about" className="font-medium underline underline-offset-2">
                  Tentang
                </Link>
                .
              </p>
            </div>
            <div className="text-foreground">
              <DemoPicker className="lg:grid-cols-4" />
            </div>
            <p className="text-sm opacity-90">Admin bisa mengembalikan data demo ke kondisi awal kapan saja.</p>
          </div>
        </section>

        <section aria-labelledby="stack-title">
          <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 lg:grid-cols-[1fr_1.6fr] lg:gap-16 lg:py-24">
            <div className="reveal grid content-start gap-4">
              <h2 id="stack-title" className="text-3xl font-semibold tracking-tight">
                Dibangun dengan
              </h2>
              <p className="text-muted-foreground">
                Proyek portofolio full-stack. Kode, migrasi database, dan test-nya bisa dilihat langsung.
              </p>
              <Suspense fallback={<span className="block h-10 w-64 animate-pulse rounded-md bg-muted" />}>
                <SourceLinks />
              </Suspense>
            </div>
            <dl className="reveal grid gap-x-8 sm:grid-cols-2">
              {STACK.map(([name, what]) => (
                <div key={name} className="grid gap-0.5 border-t py-4">
                  <dt className="font-semibold">{name}</dt>
                  <dd className="text-sm text-muted-foreground">{what}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>
      <SiteFooter>
        <Suspense fallback={<span className="inline-block h-4 w-48 animate-pulse rounded bg-muted" />}>
          <FooterCredit />
        </Suspense>
      </SiteFooter>
    </div>
  );
}
