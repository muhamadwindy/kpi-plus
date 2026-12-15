# KPI Plus

Aplikasi manajemen KPI pegawai berbasis **Balanced Scorecard**, dibuat untuk studi kasus bank fiktif **Bank Sulistiyo**. Satu siklus penilaian ditangani dari awal sampai akhir: admin menyiapkan data dan membagikan lembar KPI, pegawai mengisi realisasi, atasan menyetujui atau mengembalikan, dan skor dihitung otomatis.

> **Status: sedang dibangun (tahap 5 dari 13).** Fondasi, data master, periode, dan rute approval sudah jalan. Alur penilaian, dashboard, dan live demo menyusul. Lihat [Progres](#progres).

## Masalah yang dipecahkan

Penilaian KPI yang dikelola lewat Excel biasanya lambat dan rawan salah. File berpindah tangan lewat email, rumus skor bisa tertimpa, total bobot tidak dicek, dan sulit tahu lembar siapa yang tertahan di atasan mana. KPI Plus memindahkan proses itu ke satu aplikasi dengan alur persetujuan yang jelas, rumus skor yang terkunci, dan riwayat setiap aksi.

## Progres

- [x] 1. Setup Next.js, Prisma, Neon, Better Auth (login, logout, ganti password)
- [x] 2. Skema database, migrasi, dan seed dari CSV
- [x] 3. Layout, navigasi per role, lonceng notifikasi
- [x] 4. CRUD data master + import/export CSV & Excel
- [x] 5. Periode, rute approval, delegasi
- [x] 6. Generate â†’ preview admin â†’ blast
- [ ] 7. Lembar KPI pegawai: realisasi, item custom, bukti dukung, reset/undo, submit
- [ ] 8. Approval 1 & 2, reject, riwayat
- [ ] 9. Mundurkan dan ganti workflow
- [ ] 10. Dashboard + export
- [ ] 11. Audit log, halaman login lengkap, rate limiting, header keamanan
- [ ] 12. Landing page, login demo sekali klik, tur, papan apresiasi, profil perusahaan, Reset Demo harian
- [ ] 13. Test E2E, deploy Vercel

## Fitur

**Sudah jalan**

- **Login, logout, dan ganti password.** Ganti password otomatis mengeluarkan sesi di perangkat lain. Aturan password: minimal 8 karakter, berisi huruf dan angka.
- **Navigasi sesuai role.** Peran atasan tidak disimpan di akun, tapi diturunkan dari rute approval. Satu orang bisa sekaligus pegawai dan atasan.
- **Lonceng notifikasi.** Diperbarui tiap 30 detik tanpa websocket, dan berhenti saat tab tidak dibuka.
- **Data master**: unit organisasi bertingkat, posisi, pegawai, master KPI, dan mapping posisi â†’ KPI.
  - Import CSV/Excel bersifat semua-atau-tidak-sama-sekali: satu baris salah membatalkan seluruh file, dan error ditampilkan per nomor baris.
  - Format import sama dengan file di folder [`seed/`](seed/), jadi hasil export bisa di-import ulang.
  - Setiap perubahan tercatat di audit log beserta kondisi sebelum dan sesudahnya.
- **Periode penilaian.** Statusnya Draf â†’ Berjalan â†’ Ditutup. Setelah ditutup, lembar dan rute terkunci, dan hanya admin yang bisa membukanya kembali.
- **Rute approval otomatis.** Atasan 1 dan 2 diturunkan dari struktur organisasi (jabatan kosong dilewati), lalu bisa diubah manual per pegawai.
- **Delegasi.** Atasan menunjuk pengganti untuk rentang tanggal tertentu. Rentang yang bertabrakan ditolak.
- **Dark mode** dan tampilan responsif sampai layar HP.

**Direncanakan**

- Alur lembar KPI lengkap, dengan item master yang terkunci dan item custom dari pegawai.
- Upload bukti dukung, serta reset isian dengan undo.
- Dashboard admin, atasan, dan pegawai, plus export Excel.
- Akun demo yang bisa login sekali klik, dengan data yang direset tiap hari.

## Akun demo

Semua akun memakai password `Demo123!`. Live demo belum tersedia; akun ini bisa dipakai setelah menjalankan seed secara lokal.

| Email | Peran |
|---|---|
| `admin@banksulistiyo.id` | Admin |
| `rina.kartika@banksulistiyo.id` | Kepala Divisi, atasan 2 |
| `budi.santoso@banksulistiyo.id` | Kepala Bagian, atasan 1 |
| `dewi.lestari@banksulistiyo.id` | Staf (lembar 2026 siap diisi) |

## Metode penilaian

Setiap KPI masuk ke salah satu dari empat perspektif Balanced Scorecard: **Finansial**, **Nasabah**, **Proses Internal**, dan **Pembelajaran & Pertumbuhan**. Indikatornya disusun mengikuti prinsip SMART.

| Komponen | Rumus |
|---|---|
| Capaian (makin tinggi makin baik) | realisasi Ã· target |
| Capaian (makin rendah makin baik) | target Ã· realisasi |
| Batas capaian | maksimal 120% |
| Skor item | capaian Ã— bobot |
| Skor lembar | jumlah skor item (total bobot wajib 100) |

| Predikat | Skor | Warna di aplikasi |
|---|---|---|
| ðŸŸ¡ **Istimewa** | â‰¥ 110 | emas |
| ðŸŸ¢ **Sangat Baik** | â‰¥ 100 | hijau |
| ðŸ”µ **Baik** | â‰¥ 90 | biru |
| ðŸŸ  **Cukup** | â‰¥ 75 | oranye |
| ðŸ”´ **Kurang** | < 75 | merah |

Rumus ini ada di satu tempat, [`src/lib/domain/scoring.ts`](src/lib/domain/scoring.ts), dan dipakai bersama oleh aplikasi dan seed.

## Alur lembar KPI

```mermaid
flowchart LR
    G([Admin generate]) --> PREVIEW
    PREVIEW -->|Blast| SA[SELF_ASSESSMENT]
    SA -->|Pegawai submit| A1[APPROVAL_1]
    A1 -->|Atasan 1 setuju| A2[APPROVAL_2]
    A1 -->|Atasan 1 setuju,<br/>tanpa atasan 2| DONE([DONE])
    A2 -->|Atasan 2 setuju| DONE
    A1 -. Atasan 1 reject + alasan .-> R[REJECTED]
    A2 -. Atasan 2 reject + alasan .-> R
    R -->|Pegawai perbaiki<br/>& submit ulang| A1
```

Atasan 1 dan atasan 2 sama-sama bisa menolak. Penolakan wajib menyertakan alasan dan bisa disertai catatan per item. Lembar kembali ke pegawai untuk diperbaiki, lalu setelah submit ulang diperiksa lagi mulai dari atasan 1.

## Arsitektur

```mermaid
flowchart LR
    Browser -->|Server Components & Server Actions| Next[Next.js App Router]
    Browser -->|polling 30 dtk| API[/api/notifications/]
    Next --> Proxy[proxy.ts<br/>cek cookie sesi]
    Next --> Auth[Better Auth]
    Next --> Domain[lib/domain<br/>skor, hierarki unit]
    Next --> Queries[lib/db/queries<br/>lib/master/server]
    Auth --> DB[(Neon PostgreSQL)]
    Queries -->|Prisma| DB
```

Pembagian tanggung jawabnya sebagai berikut:

- Aturan bisnis ada di `lib/domain`, dan modul ini tidak menyentuh database, jadi mudah dites.
- Query database ada di `lib/db/queries` dan `lib/master/server`.
- Komponen UI menerima data lewat props.
- Pengecekan role selalu terjadi di server lewat `requireRole`. Menu yang disembunyikan di UI bukan bentuk proteksi.

## Skema database (inti)

```mermaid
erDiagram
    org_units ||--o{ org_units : "induk"
    org_units ||--o{ positions : ""
    positions ||--o{ employees : ""
    positions ||--o{ position_kpi : ""
    kpi_master ||--o{ position_kpi : ""
    user ||--o| employees : "akun login"
    periods ||--o{ approval_routes : ""
    employees ||--o{ approval_routes : "pegawai / atasan"
    periods ||--o{ kpi_sheets : ""
    employees ||--o{ kpi_sheets : "pemilik / atasan"
    kpi_sheets ||--o{ kpi_sheet_items : ""
    kpi_sheets ||--o{ approval_history : ""
    kpi_sheets ||--o{ sheet_snapshots : "untuk undo reset"
    user ||--o{ notifications : ""
    user ||--o{ audit_logs : "pelaku"
```

Saat lembar di-generate, nama, bobot, dan target item disalin dari master. Karena itu perubahan data master tidak mengubah lembar yang sedang berjalan. Atasan juga disalin ke lembar, supaya penggantian atasan cukup mengubah lembar itu saja.

## Keputusan teknis

| Pilihan | Alasan |
|---|---|
| **Next.js App Router + Server Actions** | Form langsung memanggil fungsi server tanpa lapisan REST terpisah. Validasi Zod yang sama dipakai di form dan di server. |
| **Neon + Prisma 7** | PostgreSQL serverless yang cocok dengan Vercel. Prisma memberi query bertipe dari satu file skema yang mudah dibaca. Adapter Neon (WebSocket) dipakai karena import dan workflow butuh transaksi interaktif. |
| **Migrasi, bukan `db push`** | Setiap perubahan skema tersimpan sebagai file SQL di [`prisma/migrations/`](prisma/migrations/), sehingga bisa direview dan diulang. Check constraint yang tidak bisa ditulis di `schema.prisma` ditambahkan langsung di file migrasinya. |
| **Better Auth** | Hash password, sesi di database, dan ganti password tersedia bawaan, tanpa layanan auth pihak ketiga. |
| **Seed deterministik** | Angka realisasi dibuat dengan PRNG ber-seed tetap, jadi Reset Demo selalu menghasilkan data yang sama. |
| **PGlite untuk test** | Test integrasi menjalankan migrasi asli dan seed di Postgres in-process, tanpa Docker atau koneksi ke Neon. |
| **shadcn/ui (ditulis manual) + Tailwind v4** | Komponen milik sendiri dan mudah disesuaikan. Warna brand cukup diatur lewat CSS variable di `globals.css`. |

## Menjalankan secara lokal

Prasyarat: Node.js versi terbaru dan database PostgreSQL. Neon free tier sudah cukup.

```bash
git clone https://github.com/muhamadwindy/kpi-plus.git
cd kpi-plus
npm install

cp .env.example .env.local
# Isi DATABASE_URL, BETTER_AUTH_SECRET (openssl rand -base64 32), BETTER_AUTH_URL=http://localhost:3000

npm run db:migrate   # buat tabel dari file migrasi
npm run db:seed      # isi data master + data demo 2025/2026
npm run dev
```

Buka http://localhost:3000 lalu login dengan salah satu [akun demo](#akun-demo).

| Script | Fungsi |
|---|---|
| `npm run db:migration -- --name <nama>` | Buat file migrasi baru setelah `prisma/schema.prisma` diubah (tanpa langsung menjalankannya) |
| `npm run db:migrate` | Jalankan migrasi yang belum diterapkan |
| `npm run db:generate` | Buat ulang client Prisma (otomatis saat `npm install` dan `npm run build`) |
| `npm run db:seed` | Kosongkan database lalu isi ulang data demo (dalam satu transaksi) |
| `npm run db:studio` | Buka Prisma Studio |
| `npm test` | Jalankan semua test |

## Test

```bash
npm test
```

Ada 69 test (Vitest), yang mencakup:

- rumus skor dan predikat, termasuk batas 120% dan kasus nol;
- aturan hierarki unit, transisi status periode, dan menu per role;
- rute approval: hasil isi otomatis dari struktur organisasi identik dengan `approval_routes.csv`, rute manual tidak tertimpa kecuali diminta, dan delegasi yang bertabrakan ditolak;
- seed: jumlah data, bobot 100 per posisi, password demo, status campuran 2026, riwayat yang konsisten dengan status, dan hasil yang identik saat seed diulang;
- data master: import ulang file seed, rollback saat ada baris salah, urutan unit induk, sinkronisasi akun pegawai, proteksi hapus, dan export CSV yang aman dari formula injection;
- workflow lembar KPI: transisi status yang sah dan yang ditolak (termasuk reject di approval 1 maupun 2), generate yang tidak menimpa lembar yang sudah dikirim, dan blast yang ditolak bila bobot belum 100.

Test E2E (Playwright) dan skor Lighthouse akan ditambahkan di tahap 13.

## Struktur folder

```
src/
â”œâ”€â”€ app/
â”‚   â”œâ”€â”€ (auth)/          login + server action auth
â”‚   â”œâ”€â”€ (app)/           halaman setelah login (dashboard, admin, lembar, persetujuan)
â”‚   â””â”€â”€ api/             auth, notifikasi, export
â”œâ”€â”€ components/          UI bersama + komponen shadcn di components/ui
â”œâ”€â”€ lib/
â”‚   â”œâ”€â”€ domain/          aturan bisnis murni (skor, hierarki unit)
â”‚   â”œâ”€â”€ db/              client Prisma, query, seed
â”‚   â”œâ”€â”€ master/          definisi + logika server data master
â”‚   â””â”€â”€ viewer.ts        user aktif, role, requireRole
â””â”€â”€ proxy.ts             redirect ke /login jika belum masuk
prisma/                  schema.prisma + file migrasi SQL
seed/                    CSV sumber data master
docs/SPEC.md             spesifikasi lengkap
```

Spesifikasi lengkap ada di [`docs/SPEC.md`](docs/SPEC.md).

## Catatan

Semua nama, data, dan institusi di aplikasi ini fiktif. Aplikasi ini hanya menilai KPI, tanpa penilaian perilaku atau kompetensi.

---

Dibuat oleh [Muhamad Windy Sulistiyo](https://github.com/muhamadwindy).
