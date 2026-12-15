# KPI Plus: Spesifikasi

Aplikasi manajemen KPI pegawai untuk studi kasus fiktif **Bank Sulistiyo**. Dibuat sebagai proyek portofolio.

## Lokasi Project

```
KPI Plus/
├── SPEC.md      ← dokumen ini
├── seed/        ← CSV data master (sumber asli)
└── source/      ← project Next.js dibuat DI SINI (root repo git)
```

Langkah awal:
1. `cd source` lalu `npx create-next-app@latest .` (TypeScript, Tailwind, App Router, ESLint, `src/` dir).
2. Salin `../seed/*.csv` ke `source/seed/`, supaya ikut ter-commit dan bisa dibaca script seed di Vercel.
3. Salin `SPEC.md` ke `source/docs/SPEC.md`.
4. Buat repo GitHub kosong, lalu `git remote add origin <url>` dan `git push -u origin main`.
5. Import repo di Vercel, lalu pasang integrasi Neon, Upstash, dan Blob.

Nama folder sengaja `source`, bukan `app`, supaya tidak tertukar dengan folder `app/` milik Next.js.

## Stack

- Next.js (App Router, TypeScript, Server Actions)
- Neon (PostgreSQL) + Prisma 7 (adapter Neon)
- Better Auth: login, logout, ganti password, lupa/reset password
- shadcn/ui + Tailwind
- Deploy ke Vercel
- Upstash Redis (rate limiting), Vercel Blob (upload), Vercel Cron (reset demo harian)
- Konfigurasi lewat `.env`:
  - `DATABASE_URL`
  - `BETTER_AUTH_SECRET`
  - `BETTER_AUTH_URL`
  - `UPSTASH_REDIS_REST_URL`
  - `UPSTASH_REDIS_REST_TOKEN`
  - `BLOB_READ_WRITE_TOKEN`
  - `CRON_SECRET`

## Prinsip Kode (pendekatan senior programmer)

- **SOLID**:
  - Satu modul punya satu tanggung jawab: query DB di `lib/db/queries`, aturan bisnis (transisi status, hitung skor) di `lib/domain`, UI di `components`/`app`.
  - Komponen menerima data lewat props, tidak mengambil data sendiri secara tersembunyi.
- **KISS**: solusi paling sederhana yang benar. Server Actions + Prisma langsung, tanpa lapisan repository/service generik.
- **YAGNI**: jangan bikin fitur, opsi konfigurasi, atau abstraksi yang belum dipakai.
- **DRY**: aturan yang dipakai di banyak tempat ditulis sekali.
  - Transisi status workflow ada di satu state machine (`lib/domain/workflow.ts`).
  - Rumus skor ada di satu fungsi (`lib/domain/scoring.ts`).
  - Skema validasi Zod dipakai bersama oleh form dan server action.
- Logika domain (`workflow.ts`, `scoring.ts`) wajib punya unit test (Vitest).
- Tanpa `console.log` yang tertinggal. Komentar seperlunya.

## Tampilan

- Tailwind CSS + shadcn/ui, desain bersih dan modern, bukan template admin generik.
- **Identitas Bank Sulistiyo**: satu warna utama (misalnya hijau tua / teal) dan satu warna aksen. Didefinisikan sebagai CSS variable di `globals.css`, tidak di-hardcode per komponen.
- Mendukung dark mode.
- **Halaman login**: dua kolom. Kiri form login + akun demo, kanan panel BSC & SMART dengan ilustrasi atau ikon 4 perspektif.
- **Layout aplikasi**: sidebar yang bisa diciutkan, topbar berisi lonceng notifikasi dan menu user.
- **Status lembar**: ditampilkan sebagai badge berwarna yang konsisten di semua halaman (satu komponen `StatusBadge`).
- **Timeline riwayat persetujuan**: vertikal dengan ikon per aksi.
- **Dashboard**: kartu ringkasan + grafik (Recharts) dengan palet yang selaras dengan warna utama.
- **State kosong, loading (skeleton), dan error** didesain, bukan teks polos.
- Responsif sampai layar HP.

## Metode KPI

- **Balanced Scorecard (BSC)**: setiap KPI masuk salah satu dari 4 perspektif:
  - Finansial
  - Nasabah
  - Proses Internal
  - Pembelajaran & Pertumbuhan
- **SMART**: setiap indikator harus Specific, Measurable, Achievable, Relevant, Time-bound.

Halaman login menampilkan panel singkat yang menjelaskan BSC dan SMART, plus tombol akun demo.

## Role

| Role | Akses |
|---|---|
| Admin | Data master, periode, rute approval, generate & preview, blast, ganti/mundurkan workflow, dashboard semua |
| Pegawai | Isi lembar KPI sendiri (self assessment), tambah indikator custom |
| Atasan 1 / Atasan 2 | Approve/reject lembar bawahan |

Role atasan ditentukan dari `approval_routes`, tidak perlu disimpan sebagai role tetap. Satu user bisa sekaligus menjadi pegawai dan atasan.

## Alur Lembar KPI

```
PREVIEW (admin cek)
   │ blast
   ▼
SELF_ASSESSMENT ◄──────────────┐
   │ pegawai submit            │
   ▼                           │
APPROVAL_1 ── reject ──►  REJECTED (kembali ke pegawai untuk revisi)
   │ setuju                    ▲
   ▼                           │
APPROVAL_2 ── reject ──────────┘
   │ setuju (atau langsung dari APPROVAL_1 bila atasan 2 kosong)
   ▼
DONE
```

Atasan 1 maupun atasan 2 bisa menolak. Lembar `REJECTED` kembali ke tahap self assessment: pegawai merevisi seperti saat `SELF_ASSESSMENT`, lalu submit lagi dan alurnya diulang dari atasan 1.

1. **Generate**: admin memilih periode. Sistem membuat lembar untuk setiap pegawai aktif. Item lembar diambil dari `position_kpi` posisi pegawai, dan atasan diambil dari `approval_routes`. Status awal: `PREVIEW`.
2. **Preview admin**: admin memeriksa item KPI, total bobot (harus 100%), serta atasan 1 dan 2. Admin bisa memperbaiki data lalu generate ulang per pegawai atau semua (hanya lembar yang masih `PREVIEW`).
3. **Blast**: semua lembar `PREVIEW` dalam periode pindah ke `SELF_ASSESSMENT`. Pegawai mendapat notifikasi.
4. **Self assessment**: pegawai mengisi realisasi dan bukti dukung, lalu bisa menambah indikator custom. Setelah itu submit.
5. **Approval 1 → Approval 2**: di kedua tahap, atasan bisa approve atau reject. Reject wajib menyertakan alasan dan bisa berisi komentar per item. Status menjadi `REJECTED`; lembar kembali ke pegawai (tahap self assessment) untuk direvisi, lalu disubmit lagi.
6. Kalau atasan 2 kosong, setelah approval 1 status langsung `DONE`.

## Fitur

### Autentikasi
- Login, logout, ganti password, lupa password (link reset via email; di mode demo cukup tampilkan link di log).
- Akun demo per role dengan password seragam, tercantum di halaman login.

### Data master (Admin, CRUD + import CSV/Excel + export)
- Unit organisasi (bertingkat: Direktorat → Divisi → Bagian)
- Posisi
- Pegawai (terhubung ke user dan posisi)
- Master KPI (perspektif BSC, satuan, polaritas, target default)
- Mapping posisi → KPI (bobot dan target per posisi)

### Periode
- Buat periode (tahun, tanggal buka/tutup self assessment).
- Setelah periode ditutup, lembar terkunci dan hanya admin yang bisa membuka kembali.

### Rute approval
- Atasan 1 dan atasan 2 per pegawai per periode. Bisa diisi otomatis dari struktur organisasi, lalu diedit manual.
- Delegasi: atasan menunjuk pengganti sementara untuk rentang tanggal tertentu.

### Lembar KPI pegawai
- Item dari master: nama, target, dan polaritas **terkunci**. Pegawai mengisi realisasi dan boleh **membagi ulang bobotnya**.
- Item **custom** ditambah pegawai dan bisa di-CRUD penuh (nama, perspektif, satuan, polaritas, bobot, target, realisasi) selama status `SELF_ASSESSMENT` atau `REJECTED`.
- Aturan bobot (lihat bagian Skor) berlaku untuk item master dan custom sekaligus. Total bobot ditampilkan real-time di lembar, merah bila belum tepat 100.
- Upload bukti dukung per item (Vercel Blob atau penyimpanan lain; maksimal beberapa MB).
- **Reset isian**: kosongkan semua realisasi dan item custom. Sebelum reset, kondisi lama disimpan ke snapshot.
- **Undo reset**: kembalikan dari snapshot terakhir. Undo hanya tersedia sampai ada perubahan berikutnya.

### Skor
- Capaian per item:
  - Polaritas `HIGHER_BETTER`: `realisasi / target`
  - Polaritas `LOWER_BETTER`: `target / realisasi`
- Batas atas capaian 120%.
- Skor item = capaian × bobot.
- Skor lembar = jumlah skor item.
- Predikat:
  - ≥ 110: Istimewa
  - ≥ 100: Sangat Baik
  - ≥ 90: Baik
  - ≥ 75: Cukup
  - < 75: Kurang
- Setiap predikat punya warna sendiri yang konsisten di semua halaman (komponen `GradeBadge`): Istimewa emas, Sangat Baik hijau, Baik biru, Cukup oranye, Kurang merah.
- Aturan bobot (satu fungsi `checkWeights` di `lib/domain/weights.ts`, dipakai indikator di form dan server action):
  - Bobot tiap item minimal 5, maksimal 40.
  - Total bobot item custom maksimal 30.
  - Total bobot semua item wajib tepat 100 untuk bisa submit. Lembar boleh disimpan sementara walau total belum 100.

### Workflow admin
- **Mundurkan workflow**: kembalikan lembar ke status sebelumnya (misalnya dari `APPROVAL_2` ke `APPROVAL_1`) dengan alasan.
- **Ganti workflow**: ubah atasan 1/2 pada lembar yang sedang berjalan. Notifikasi dikirim ke atasan baru.
- Semua aksi admin tercatat di riwayat.

### Riwayat persetujuan
- Timeline per lembar: siapa, aksi apa (submit, approve, reject, mundurkan, ganti atasan, reset, undo reset), kapan, dan catatannya.

### Notifikasi
- Ikon lonceng dengan jumlah belum dibaca.
- Dipicu oleh:
  - Blast
  - Lembar masuk antrean approval
  - Reject
  - Approve final
  - Workflow diubah admin
- Polling setiap ±30 detik, tanpa websocket.

### Dashboard
- **Admin**:
  - Progres per status (berapa lembar di tiap tahap)
  - Rata-rata skor per unit
  - Distribusi predikat
  - Skor per perspektif BSC
  - Daftar lembar yang tertahan lama di approval
- **Atasan**: bawahan dan statusnya, antrean approval.
- **Pegawai**: skor sendiri, capaian per item, perbandingan antar periode.
- Export Excel.

### Audit log
- Perubahan data master dan aksi admin (tabel, id, sebelum/sesudah, user, waktu). Ini terpisah dari riwayat persetujuan lembar.

## Fitur untuk Portofolio (target pengunjung: rekruter)

### Kesan pertama
- **Landing page** (`/`) sebelum login:
  - Masalah yang dipecahkan: penilaian KPI manual di Excel lambat dan rawan salah.
  - 3–4 fitur unggulan dengan screenshot.
  - Tombol **Coba sebagai Admin / Atasan / Pegawai**: sekali klik langsung login ke akun demo tanpa mengetik password.
- **Tur interaktif** saat pertama login per role: 4–5 langkah yang menunjukkan fitur utama, bisa dilewati, status selesai disimpan per user.
- **Data demo hidup**: seed lembar KPI 2025 (semua `DONE`) dan 2026 dalam campuran status (`SELF_ASSESSMENT`, `APPROVAL_1`, `APPROVAL_2`, `REJECTED`, `DONE`). Tujuannya supaya dashboard langsung terisi.
- **Reset Demo** (tombol di menu admin):
  - Menghapus semua data transaksi lalu menjalankan seed ulang.
  - Juga dijalankan otomatis setiap hari lewat Vercel Cron.

### Semangat sukses
- Confetti ringan saat lembar final disetujui atau skor ≥ 100.
- Progress ring capaian di dashboard pegawai, dengan pesan sesuai predikat (misalnya "Target terlampaui!").
- **Papan apresiasi**: Top 5 pegawai dan Top 3 unit berdasarkan skor periode terakhir.
- Grafik tren skor 2025 → 2026.

### Halaman Tentang Proyek (`/about`)
- Tech stack, keputusan desain, diagram alur status, link GitHub dan LinkedIn.
- Isinya diambil dari data profil perusahaan dan pemilik proyek (lihat menu di bawah), bukan di-hardcode.

### Menu Admin: Profil Perusahaan
Admin bisa mengedit:
- Nama perusahaan, tagline, deskripsi singkat
- Logo (upload)
- Warna utama dan aksen, otomatis dipakai di seluruh tampilan lewat CSS variable
- Kontak (alamat, email, telepon)
- Konten halaman Tentang Proyek: nama pemilik, foto, bio, link GitHub/LinkedIn/portofolio

Disimpan di tabel `company_profile` (satu baris). Default: Bank Sulistiyo.

### README
- Screenshot atau GIF demo, link live demo, dan akun demo
- Fitur utama
- Diagram arsitektur, ERD, dan diagram alur status (Mermaid)
- Alasan pemilihan teknologi
- Cara menjalankan lokal
- Hasil test dan skor Lighthouse

### Test
- **Unit (Vitest)**: `workflow.ts`, `scoring.ts`, dan validasi Zod.
- **E2E (Playwright)**: login demo, generate → preview → blast, pegawai mengisi dan submit, atasan reject, pegawai submit ulang, approve 1 dan 2 sampai `DONE`, reset dan undo reset.
- Tanpa GitHub Actions; deploy lewat Vercel. Test dijalankan lokal (`npm test`, `npm run test:e2e`).

## Keamanan

- **Rate limiting** (Upstash Redis + `@upstash/ratelimit`, gratis lewat integrasi Vercel):

  | Target | Batas |
  |---|---|
  | Login | 5 percobaan / 15 menit per IP + email |
  | Lupa password | 3 / jam per email |
  | Server action yang mengubah data | 60 / menit per user |
  | Reset Demo | 1 / 5 menit |

  Melebihi batas → pesan ramah + HTTP 429.
- **Auth**:
  - Better Auth dengan password di-hash (bawaan).
  - Session cookie `httpOnly`, `secure`, `sameSite=lax`.
  - Logout menghapus session di DB.
  - Ganti password membatalkan session lain.
- **Password**: minimal 8 karakter, wajib huruf dan angka.
- **Otorisasi di server**: setiap server action dan route mengecek role dan kepemilikan data, misalnya pegawai hanya bisa mengakses lembarnya sendiri dan atasan hanya bisa mengakses lembar bawahannya. Pengecekan dibuat sebagai satu helper (`requireRole`, `requireSheetAccess`), bukan diulang di setiap action.
- **Validasi input**: semua input divalidasi Zod di server. Query DB hanya lewat Prisma (parameterized), tanpa SQL string mentah dari input pengguna.
- **Upload**:
  - Validasi tipe file (PDF/JPG/PNG) dan ukuran (maksimal 2 MB).
  - Nama file diacak.
  - Logo hanya gambar.
- **Header keamanan** (`next.config` / middleware): CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, HSTS.
- **Akun demo**:
  - Tidak bisa ganti password atau email (dicegah di server). Mencegah pengunjung mengunci akun demo.
  - Data otomatis kembali normal lewat Reset Demo harian.
- **Rahasia**: semua kunci di `.env`; `.env.example` tanpa nilai asli di repo.
- **Error**: pesan error ke user generik, detailnya hanya di log server.

## Skema Database (Prisma)

Tabel auth (`user`, `session`, `account`, `verification`) dibuat oleh Better Auth.

| Tabel | Kolom penting |
|---|---|
| `org_units` | id, code, name, level (DIREKTORAT/DIVISI/BAGIAN), parent_id |
| `positions` | id, code, name, org_unit_id, grade (STAF/KABAG/KADIV/DIREKTUR) |
| `employees` | id, nip, name, email, position_id, user_id, is_active, join_date |
| `kpi_master` | id, code, name, perspective (FINANSIAL/NASABAH/PROSES/PEMBELAJARAN), unit (%, Rp juta, kali, hari, skor), polarity, description |
| `position_kpi` | id, position_id, kpi_id, weight, target · unique(position_id, kpi_id) |
| `periods` | id, year, name, open_date, close_date, status (DRAFT/OPEN/CLOSED) |
| `approval_routes` | id, period_id, employee_id, approver1_id, approver2_id · unique(period_id, employee_id) |
| `delegations` | id, approver_id, delegate_id, start_date, end_date |
| `kpi_sheets` | id, period_id, employee_id, position_id, approver1_id, approver2_id, status, score, grade_label, submitted_at |
| `kpi_sheet_items` | id, sheet_id, kpi_id (null jika custom), source (MASTER/CUSTOM), name, perspective, unit, polarity, weight, target, actual, achievement, score, evidence_url, reviewer_note |
| `sheet_snapshots` | id, sheet_id, data (jsonb), created_by, created_at (untuk undo reset) |
| `approval_history` | id, sheet_id, actor_id, action, from_status, to_status, note, created_at |
| `notifications` | id, user_id, title, body, link, read_at, created_at |
| `audit_logs` | id, actor_id, entity, entity_id, before (jsonb), after (jsonb), created_at |
| `company_profile` | id, name, tagline, description, logo_url, primary_color, accent_color, address, email, phone, owner_name, owner_photo_url, owner_bio, github_url, linkedin_url, portfolio_url |
| `user_prefs` | user_id, tour_completed (untuk tur interaktif) |

Catatan:
- Item lembar menyalin nama, bobot, dan target dari master saat generate. Akibatnya, perubahan master tidak mengubah lembar yang sudah berjalan.
- Atasan disalin ke `kpi_sheets` saat generate, supaya ganti workflow cukup mengubah lembar.

## Data Seed

Folder `seed/` berisi CSV (UTF-8, header baris pertama):

| File | Isi |
|---|---|
| `org_units.csv` | Struktur organisasi Bank Sulistiyo |
| `positions.csv` | Posisi per unit |
| `employees.csv` | Pegawai fiktif + email login demo |
| `kpi_master.csv` | Master KPI dengan perspektif BSC |
| `position_kpi.csv` | Mapping posisi → KPI, bobot total 100 per posisi |
| `approval_routes.csv` | Atasan 1 dan 2 per pegawai (periode 2026) |

Buat `npm run db:seed` yang membaca CSV ini. Seed yang sama juga **wajib membuat data transaksi default**, supaya aplikasi langsung terisi setelah deploy atau Reset Demo:
- Periode 2025 (`CLOSED`) dan 2026 (`OPEN`).
- Lembar KPI 2025 untuk semua pegawai, status `DONE`, realisasi dan skor terisi.
- Lembar KPI 2026 dengan status campuran: sebagian `SELF_ASSESSMENT`, `APPROVAL_1`, `APPROVAL_2`, `REJECTED` (dengan alasan), dan `DONE`. Lembar akun demo Dewi berstatus `SELF_ASSESSMENT`, sehingga bisa langsung dicoba isi.
- Riwayat persetujuan dan notifikasi yang sesuai dengan status tersebut.
- Nilai realisasi dibuat deterministik (pakai seed acak tetap), jadi hasilnya selalu sama setiap reset. Password semua akun demo: `Demo123!`.

Akun demo yang ditampilkan di halaman login:
- `admin@banksulistiyo.id` (Admin)
- `rina.kartika@banksulistiyo.id` (Kadiv, atasan 2)
- `budi.santoso@banksulistiyo.id` (Kabag, atasan 1)
- `dewi.lestari@banksulistiyo.id` (Staf)

## Urutan Pengerjaan

1. Setup Next.js, Prisma, Neon, dan Better Auth (login, logout, ganti password).
2. Skema DB, migrasi, dan seed dari CSV.
3. Layout, navigasi per role, dan lonceng notifikasi.
4. CRUD data master + import/export.
5. Periode + rute approval + delegasi.
6. Generate → preview admin → blast.
7. Lembar KPI pegawai: realisasi, item custom, bukti, reset/undo, submit.
8. Approval 1/2, reject, riwayat.
9. Mundurkan/ganti workflow.
10. Dashboard + export.
11. Audit log, halaman login (BSC/SMART + akun demo), keamanan (rate limit, header, otorisasi).
12. Landing page, login demo sekali klik, tur, confetti, papan apresiasi, profil perusahaan, halaman Tentang, Reset Demo + cron.
13. Test unit + E2E, README, deploy Vercel.

## Batasan

- Semua data fiktif. Jangan pakai istilah atau data dari sistem kantor mana pun.
- Tanpa penilaian perilaku atau kompetensi; aplikasi ini fokus ke KPI saja.
