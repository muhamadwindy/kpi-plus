/** Semua akun hasil seed memakai domain ini dan password yang sama, jadi diperlakukan sebagai akun demo. */
export const DEMO_DOMAIN = "@banksulistiyo.id";

export function isDemoAccount(email: string | null | undefined) {
  return Boolean(email?.toLowerCase().endsWith(DEMO_DOMAIN));
}

/** Akun demo yang ditawarkan di landing dan halaman masuk. */
export const DEMO_ACCOUNTS = [
  { key: "admin", role: "Admin", name: "Administrator", email: "admin@banksulistiyo.id", hint: "Generate lembar, pantau semua unit, kelola data master" },
  { key: "atasan2", role: "Atasan 2", name: "Rina Kartika", email: "rina.kartika@banksulistiyo.id", hint: "Kepala divisi, persetujuan tahap akhir" },
  { key: "atasan1", role: "Atasan 1", name: "Budi Santoso", email: "budi.santoso@banksulistiyo.id", hint: "Kepala bagian, periksa realisasi tim" },
  { key: "pegawai", role: "Pegawai", name: "Dewi Lestari", email: "dewi.lestari@banksulistiyo.id", hint: "Isi realisasi dan bukti, lalu submit" },
] as const;
export type DemoKey = (typeof DEMO_ACCOUNTS)[number]["key"];

export const DEMO_LOCKED_MESSAGE = "Password dan email akun demo tidak bisa diubah, supaya akun tetap bisa dipakai pengunjung lain.";
