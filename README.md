# KPI Plus

Aplikasi manajemen KPI pegawai berbasis **Balanced Scorecard**, dibuat untuk studi kasus bank fiktif **Bank Sulistiyo**. Satu siklus penilaian ditangani dari awal sampai akhir: admin menyiapkan data dan membagikan lembar KPI, pegawai mengisi realisasi, atasan menyetujui atau mengembalikan, dan skor dihitung otomatis.

**Live demo: [kpi-plus.vercel.app](https://kpi-plus.vercel.app)**, pilih peran untuk mengisi email, lalu ketik password akun demo.

> **Status: tahap 12 dari 13 selesai.** Semua fitur sudah jalan. Yang tersisa test E2E. Lihat [Progres](#progres).

## Masalah yang dipecahkan

Penilaian KPI yang dikelola lewat Excel biasanya lambat dan rawan salah. File berpindah tangan lewat email, rumus skor bisa tertimpa, total bobot tidak dicek, dan sulit tahu lembar siapa yang tertahan di atasan mana. KPI Plus memindahkan proses itu ke satu aplikasi dengan alur persetujuan yang jelas, rumus skor yang terkunci, dan riwayat setiap aksi.

## Progres

- [x] 1. Setup Next.js, Prisma, Neon, Better Auth (login, logout, ganti password)
- [x] 2. Skema database, migrasi, dan seed dari CSV
- [x] 3. Layout, navigasi per role, lonceng notifikasi
- [x] 4. CRUD data master + import/export CSV & Excel
- [x] 5. Periode, rute approval, delegasi
- [x] 6. Generate → preview admin → blast
- [x] 7. Lembar KPI pegawai: realisasi, item custom, bukti dukung, reset/undo, submit
- [x] 8. Approval 1 & 2, reject, riwayat
- [x] 9. Mundurkan dan ganti workflow
- [x] 10. Dashboard + export
- [x] 11. Audit log, lupa password, rate limiting, header keamanan, proteksi akun demo
- [x] 12. Desain halaman login, landing page, pilihan akun demo yang mengisi email, tur, papan apresiasi, profil perusahaan, Reset Demo harian
- [x] 13. Test E2E, deploy Vercel

## Fitur

**Sudah jalan**

- **Login, logout, ganti password, dan lupa password.** Ganti password otomatis mengeluarkan sesi di perangkat lain. Aturan password: minimal 8 karakter, berisi huruf dan angka. Belum ada layanan email, jadi link reset password dicatat di log server.
- **Navigasi sesuai role.** Peran atasan tidak disimpan di akun, tapi diturunkan dari rute approval. Satu orang bisa sekaligus pegawai dan atasan.
- **Lonceng notifikasi.** Diperbarui tiap 30 detik tanpa websocket, dan berhenti saat tab tidak dibuka.
- **Data master**: unit organisasi bertingkat, posisi, pegawai, master KPI, dan mapping posisi → KPI.
  - Import CSV/Excel bersifat semua-atau-tidak-sama-sekali: satu baris salah membatalkan seluruh file, dan error ditampilkan per nomor baris.
  - Format import sama dengan file di folder [`seed/`](seed/), jadi hasil export bisa di-import ulang.
  - Setiap perubahan tercatat di audit log beserta kondisi sebelum dan sesudahnya.
- **Periode penilaian.** Statusnya Draf → Berjalan → Ditutup. Setelah ditutup, lembar dan rute terkunci, dan hanya admin yang bisa membukanya kembali.
- **Rute approval otomatis.** Atasan 1 dan 2 diturunkan dari struktur organisasi (jabatan kosong dilewati), lalu bisa diubah manual per pegawai.
- **Delegasi.** Atasan menunjuk pengganti untuk rentang tanggal tertentu. Rentang yang bertabrakan ditolak.
- **Generate, preview, dan blast.** Admin membuat lembar dari data master, memeriksanya, lalu mengirim ke semua pegawai sekaligus. Pegawai mendapat notifikasi.
- **Lembar KPI pegawai.**
  - Nama, target, dan polaritas item master terkunci. Pegawai mengisi realisasi dan boleh membagi ulang bobot.
  - Pegawai bisa menambah indikator custom. Bobot tiap item 5–40, total custom maksimal 30, dan total harus tepat 100 sebelum submit. Total bobot dan skor sementara tampil langsung saat mengetik.
  - Bukti dukung (PDF/gambar, maksimal 4 MB) disimpan private dan hanya bisa dibuka pemilik lembar, atasannya, dan admin.
  - Reset isian bisa dibatalkan selama belum ada perubahan lain.
  - Setiap aksi yang mengubah status meminta konfirmasi dan mengirim notifikasi ke pihak terkait.
- **Persetujuan atasan 1 dan 2.**
  - Atasan melihat antrean yang menunggu keputusannya, termasuk lembar atas nama atasan yang sedang mendelegasikan kepadanya.
  - Setujui dengan catatan opsional, atau kembalikan dengan alasan wajib dan catatan per indikator. Penolakan bisa terjadi di atasan 1 maupun atasan 2. Lembar kembali ke pegawai untuk direvisi, dan pemeriksaan setelah submit ulang dimulai lagi dari atasan 1.
  - Riwayat per lembar: siapa melakukan apa, kapan, perpindahan statusnya, dan catatannya.
- **Monitoring lembar oleh admin.**
  - Semua lembar per periode, dengan filter status dan pencarian nama atau NIP.
  - Admin bisa memundurkan workflow satu tahap atau mengganti atasan 1 dan 2. Keduanya wajib disertai alasan, tercatat di riwayat, dan memberi notifikasi ke pegawai serta atasan terkait.
- **Dashboard per role.**
  - Admin: jumlah lembar per status, distribusi predikat, capaian per perspektif BSC, rata-rata skor per unit, dan lembar yang tertahan 7 hari atau lebih di approval.
  - Atasan: antrean keputusan dan ringkasan status lembar tim.
  - Pegawai: skor dan predikat lembar terbaru, capaian per indikator, dan tren skor antar periode.
  - Export Excel rekap satu periode (tab Ringkasan dan Detail Item), diminta lewat POST.
- **Audit log.** Perubahan data master dan aksi admin (generate, blast, mundurkan, ganti atasan) beserta nilai sebelum dan sesudahnya, dengan filter per jenis data.
- **Keamanan.**
  - Rate limit (Upstash Redis): login 5 kali per 15 menit per IP + email, lupa password 3 kali per jam per email, dan server action 60 kali per menit per sesi. Saat lokal tanpa Upstash dipakai penghitung di memori.
  - Header keamanan: CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, dan HSTS.
  - Password dan email akun demo tidak bisa diubah, baik lewat halaman maupun langsung ke API auth.
- **Untuk pengunjung.**
  - Landing page dengan masalah yang dipecahkan, fitur utama, dan tombol **Coba sebagai Admin / Atasan / Pegawai** yang mengisi email di halaman masuk; password tetap diketik sendiri.
  - Halaman masuk dua kolom: akun demo dan form email di kiri, penjelasan Balanced Scorecard dan SMART di kanan.
  - Tur singkat (4–5 langkah per peran) saat pertama masuk, bisa dilewati, statusnya disimpan per user.
  - Halaman Tentang Proyek: alur status, teknologi, keputusan desain, dan profil pembuat.
- **Semangat sukses.** Papan apresiasi (Top 5 pegawai, Top 3 unit), cincin skor dengan pesan sesuai predikat, dan confetti saat lembar disetujui final atau skor ≥ 100.
- **Profil perusahaan.** Admin mengubah nama, tagline, logo, warna utama dan aksen (langsung dipakai di seluruh tampilan), kontak, dan isi halaman Tentang.
- **Reset Demo.** Tombol di halaman Profil Perusahaan mengembalikan semua data ke kondisi awal dalam satu transaksi.
- **URL tetap bersih.** Pilihan periode dan filter disimpan di state browser, tanpa query string maupun cookie.
- **Sesi login** berakhir setelah 15 menit tanpa aktivitas.
- **Dark mode** dan tampilan responsif sampai layar HP.

## Akun demo

Di landing page dan halaman masuk, klik peran yang ingin dicoba untuk mengisi email, lalu ketik password akun demo. Password tidak ditampilkan di aplikasi; semua akun demo memakai nilai env `DEMO_PASSWORD`, baik di [live demo](https://kpi-plus.vercel.app/login) maupun setelah menjalankan seed secara lokal.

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
| Capaian (makin tinggi makin baik) | realisasi ÷ target |
| Capaian (makin rendah makin baik) | target ÷ realisasi |
| Batas capaian | maksimal 120% |
| Skor item | capaian × bobot |
| Skor lembar | jumlah skor item |
| Bobot | tiap item 5–40, total item custom maksimal 30, total semua item tepat 100 |

| Predikat | Skor | Warna di aplikasi |
|---|---|---|
| 🟡 **Istimewa** | ≥ 110 | emas |
| 🟢 **Sangat Baik** | ≥ 100 | hijau |
| 🔵 **Baik** | ≥ 90 | biru |
| 🟠 **Cukup** | ≥ 75 | oranye |
| 🔴 **Kurang** | < 75 | merah |

Rumus ini ada di satu tempat, [`src/lib/domain/scoring.ts`](src/lib/domain/scoring.ts), dan dipakai bersama oleh aplikasi dan seed.

## Alur lembar KPI

```mermaid
flowchart TD
    G([Admin generate]) --> PREVIEW
    PREVIEW -->|Blast| SA[SELF_ASSESSMENT]
    SA -->|Pegawai submit| A1[APPROVAL_1]
    A1 -->|Atasan 1 setuju| A2[APPROVAL_2]
    A1 -->|Atasan 1 setuju,<br/>tanpa atasan 2| DONE([DONE])
    A2 -->|Atasan 2 setuju| DONE
    A1 -. Atasan 1 reject + alasan .-> R[REJECTED]
    A2 -. Atasan 2 reject + alasan .-> R
    R -->|Kembali ke pegawai<br/>untuk revisi| SA
```

Atasan 1 dan atasan 2 sama-sama bisa menolak. Penolakan wajib menyertakan alasan dan bisa disertai catatan per item. Lembar kembali ke tahap self assessment: pegawai merevisi, lalu submit lagi dan alurnya diulang dari atasan 1.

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
# Isi DATABASE_URL, BETTER_AUTH_SECRET (openssl rand -base64 32), BETTER_AUTH_URL=http://localhost:3000,
# dan DEMO_PASSWORD (password semua akun demo, minimal 8 karakter)
# BLOB_READ_WRITE_TOKEN opsional saat lokal: tanpa token, bukti dukung disimpan di folder .uploads/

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
| `npm test` | Jalankan semua test unit |
| `npm run e2e` | Jalankan test E2E Playwright (default ke situs live; set `E2E_BASE_URL` untuk lokal) |

## Test

```bash
npm test
```

Ada 120 test (Vitest), yang mencakup:

- rumus skor dan predikat, termasuk batas 120% dan kasus nol;
- aturan hierarki unit, transisi status periode, dan menu per role;
- rute approval: hasil isi otomatis dari struktur organisasi identik dengan `approval_routes.csv`, rute manual tidak tertimpa kecuali diminta, dan delegasi yang bertabrakan ditolak;
- seed: jumlah data, bobot 100 per posisi, password demo, status campuran 2026, riwayat yang konsisten dengan status, dan hasil yang identik saat seed diulang;
- data master: import ulang file seed, rollback saat ada baris salah, urutan unit induk, sinkronisasi akun pegawai, proteksi hapus, dan export CSV yang aman dari formula injection;
- workflow lembar KPI: transisi status yang sah dan yang ditolak (termasuk reject di approval 1 maupun 2), generate yang tidak menimpa lembar yang sudah dikirim, dan blast yang ditolak bila bobot belum 100;
- aturan bobot lembar: tiap item 5–40, total item custom maksimal 30, total tepat 100 untuk submit, dan simpan sementara yang tetap boleh saat total belum 100;
- pengisian lembar: lembar orang lain tidak bisa diakses, item master tidak bisa dihapus, item custom terhapus bila tidak dikirim lagi, reset lalu undo mengembalikan isian persis, undo hangus setelah ada perubahan, dan submit yang mencatat riwayat serta memberi notifikasi ke atasan 1;
- persetujuan: hanya atasan pada tahap berjalan (atau penggantinya lewat delegasi) yang bisa memutuskan, approve atasan 1 meneruskan ke atasan 2, approve atasan 2 menyelesaikan lembar, dan reject di atasan 2 dengan catatan per item lalu submit ulang kembali ke atasan 1;
- tindakan admin: mundurkan satu tahap dengan riwayat dan notifikasi, ganti atasan yang menolak atasan nonaktif, self-approval, atasan 2 kosong saat lembar di approval 2, dan permintaan tanpa perubahan;
- dashboard dan export: rata-rata per kelompok, distribusi predikat, capaian perspektif yang dibatasi 120%, deteksi lembar tertahan, tren skor pegawai, dan isi file Excel yang cocok dengan jumlah lembar dan indikator;
- keamanan dan audit: rate limit menolak percobaan ke-6 lalu membuka lagi setelah jendela waktu lewat, kunci berbeda dihitung terpisah, diff audit hanya menampilkan field yang berubah, dan aksi mundurkan tercatat di audit log;
- papan apresiasi memakai periode terbaru yang punya lembar selesai dengan urutan skor yang benar, dan tur tiap peran hanya menunjuk menu yang dimiliki peran itu.

### E2E

```bash
npx playwright install chromium   # sekali saja
npm run e2e                       # ke situs live
E2E_BASE_URL=http://localhost:3000 npm run e2e
```

Set `E2E_DEMO_PASSWORD` dengan password akun demo sebelum menjalankan. Test E2E hanya membaca data, jadi aman dijalankan ke situs live. Isinya: landing dan halaman masuk tampil, halaman terlindungi mengarah ke login, pilih akun demo di landing mengisi email tanpa password, login keempat akun demo, lalu setiap peran membuka semua menu di sidebar tanpa error. Tiap peran login sekali dan sesinya dipakai ulang, karena login demo dibatasi 5 kali per 15 menit per IP. Akibatnya, menjalankan ulang dalam 15 menit akan tertahan rate limit.

## Struktur folder

```
src/
├── app/
│   ├── (auth)/          login + server action auth
│   ├── (app)/           halaman setelah login (dashboard, admin, lembar, persetujuan)
│   └── api/             auth, notifikasi, export
├── components/          UI bersama + komponen shadcn di components/ui
├── lib/
│   ├── domain/          aturan bisnis murni (skor, hierarki unit)
│   ├── db/              client Prisma, query, seed
│   ├── master/          definisi + logika server data master
│   └── viewer.ts        user aktif, role, requireRole
└── proxy.ts             redirect ke /login jika belum masuk
prisma/                  schema.prisma + file migrasi SQL
seed/                    CSV sumber data master
docs/SPEC.md             spesifikasi lengkap
```

Spesifikasi lengkap ada di [`docs/SPEC.md`](docs/SPEC.md).

## Catatan

Semua nama, data, dan institusi di aplikasi ini fiktif. Aplikasi ini hanya menilai KPI, tanpa penilaian perilaku atau kompetensi.

---

Dibuat oleh [Muhamad Windy Sulistiyo](https://github.com/muhamadwindy).
