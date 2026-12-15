import { ArrowDown, ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getCompany } from "@/lib/company";
import { companyAsset } from "@/lib/validation/company";

export const metadata: Metadata = { title: "Tentang Proyek · KPI Plus" };

const STACK = [
  ["Next.js 16 (App Router)", "Server Components dan Server Actions; halaman dirender sebagian statis, sebagian di-stream."],
  ["PostgreSQL (Neon) + Prisma 7", "Skema bertipe dan migrasi SQL yang di-commit; transaksi untuk workflow dan import."],
  ["Better Auth", "Sesi di database, berakhir setelah 15 menit tanpa aktivitas."],
  ["Tailwind CSS + shadcn/ui", "Warna brand dari satu set CSS variable, diatur lewat menu Profil Perusahaan."],
  ["Recharts + ExcelJS", "Grafik dashboard dan export rekap Excel."],
  ["Upstash Redis, Vercel Blob, Vercel Cron", "Rate limit, penyimpanan bukti dukung private, dan reset data demo harian."],
  ["Vitest", "Unit dan integration test di PostgreSQL in-memory (PGlite) dengan migrasi dan seed yang sama."],
];

const DECISIONS = [
  ["Aturan bisnis di satu tempat", "Skor, bobot, dan transisi status ditulis sebagai fungsi murni di lib/domain dan dipakai oleh form sekaligus server action, lengkap dengan test."],
  ["Atasan disalin ke lembar", "Mengganti atasan di tengah periode cukup mengubah lembar itu, tanpa menyentuh rute approval pegawai lain."],
  ["Item lembar menyalin master", "Perubahan master KPI tidak mengubah lembar yang sudah berjalan."],
  ["Setiap aksi dikonfirmasi dan diberi tahu", "Perubahan status selalu lewat dialog konfirmasi dan mengirim notifikasi ke pihak terkait."],
  ["URL bersih", "Tidak ada query string: pilihan periode dan filter disimpan di state browser, parameter lebih dari satu dikirim lewat POST."],
];

const FLOW = [
  ["PREVIEW", "Admin generate lembar dan memeriksanya"],
  ["SELF_ASSESSMENT", "Pegawai mengisi realisasi dan bukti, lalu submit"],
  ["APPROVAL_1", "Atasan 1 menyetujui atau mengembalikan"],
  ["APPROVAL_2", "Atasan 2 menyetujui atau mengembalikan"],
  ["DONE", "Skor final dan predikat"],
];

async function Owner() {
  const c = await getCompany();
  const links = [
    ["GitHub", c.githubUrl],
    ["LinkedIn", c.linkedinUrl],
    ["Portofolio", c.portfolioUrl],
  ].filter((l): l is [string, string] => Boolean(l[1]));
  return (
    <section aria-labelledby="owner-title" className="grid gap-5 rounded-2xl border bg-card p-6 sm:grid-cols-[auto_1fr] sm:items-start">
      {c.hasOwnerPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element -- foto dari route API sendiri
        <img src={companyAsset("owner-photo", c.version)} alt={c.ownerName ?? ""} className="size-24 rounded-2xl object-cover" />
      ) : (
        <span aria-hidden className="grid size-24 place-items-center rounded-2xl bg-primary/10 text-2xl font-semibold text-primary">
          {(c.ownerName ?? "?")
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0])
            .join("")}
        </span>
      )}
      <div className="grid gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Dibuat oleh</p>
          <h2 id="owner-title" className="text-xl font-semibold">
            {c.ownerName ?? "Pemilik proyek"}
          </h2>
        </div>
        {c.ownerBio && <p className="whitespace-pre-line text-muted-foreground">{c.ownerBio}</p>}
        {links.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {links.map(([label, href]) => (
              <li key={label}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm hover:bg-muted"
                >
                  {label} <ExternalLink className="size-3.5" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

async function Contact() {
  const c = await getCompany();
  return (
    <>
      <span className="font-medium text-foreground">{c.name}</span>
      {c.address && (
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="size-3.5" aria-hidden /> {c.address}
        </span>
      )}
      {c.email && (
        <span className="inline-flex items-center gap-1.5">
          <Mail className="size-3.5" aria-hidden /> {c.email}
        </span>
      )}
      {c.phone && (
        <span className="inline-flex items-center gap-1.5">
          <Phone className="size-3.5" aria-hidden /> {c.phone}
        </span>
      )}
    </>
  );
}

export default function AboutPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-4xl flex-1 gap-14 px-6 py-14">
        <div className="grid gap-3">
          <h1 className="text-4xl font-semibold tracking-tight">Tentang proyek</h1>
          <p className="max-w-2xl text-lg text-muted-foreground">
            KPI Plus adalah aplikasi manajemen KPI pegawai untuk bank fiktif. Fokusnya alur kerja yang lengkap: dari data master,
            lembar KPI, persetujuan berjenjang, sampai dashboard dan audit.
          </p>
        </div>

        <Suspense fallback={<Skeleton className="h-40 rounded-2xl" />}>
          <Owner />
        </Suspense>

        <section aria-labelledby="flow-title" className="grid gap-5">
          <h2 id="flow-title" className="text-2xl font-semibold">
            Alur status lembar
          </h2>
          <ol className="grid max-w-md gap-1">
            {FLOW.map(([status, text], i) => (
              <li key={status} className="grid gap-1">
                <div className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3">
                  <code className="rounded bg-primary/10 px-1.5 py-0.5 text-xs font-semibold text-primary">{status}</code>
                  <span className="text-sm">{text}</span>
                </div>
                {i < FLOW.length - 1 && <ArrowDown className="mx-auto size-4 text-muted-foreground" aria-hidden />}
              </li>
            ))}
          </ol>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Bila atasan 1 atau 2 mengembalikan lembar, statusnya menjadi <code>REJECTED</code> dan lembar kembali ke pegawai
            untuk direvisi, lalu diperiksa lagi dari atasan 1. Admin bisa memundurkan status satu tahap dengan alasan.
          </p>
        </section>

        <section aria-labelledby="stack-title" className="grid gap-5">
          <h2 id="stack-title" className="text-2xl font-semibold">
            Teknologi
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            {STACK.map(([name, why]) => (
              <div key={name} className="grid gap-1">
                <dt className="font-medium">{name}</dt>
                <dd className="text-sm text-muted-foreground">{why}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="decisions-title" className="grid gap-5">
          <h2 id="decisions-title" className="text-2xl font-semibold">
            Keputusan desain
          </h2>
          <dl className="grid gap-4">
            {DECISIONS.map(([title, body]) => (
              <div key={title} className="grid gap-1 border-l-2 border-primary/40 pl-4">
                <dt className="font-medium">{title}</dt>
                <dd className="text-sm text-muted-foreground">{body}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <SiteFooter>
        <Suspense>
          <Contact />
        </Suspense>
      </SiteFooter>
    </div>
  );
}
