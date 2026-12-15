/** Semua akun hasil seed memakai domain ini dan password yang sama, jadi diperlakukan sebagai akun demo. */
export const DEMO_DOMAIN = "@banksulistiyo.id";

export function isDemoAccount(email: string | null | undefined) {
  return Boolean(email?.toLowerCase().endsWith(DEMO_DOMAIN));
}

export const DEMO_LOCKED_MESSAGE = "Password dan email akun demo tidak bisa diubah, supaya akun tetap bisa dipakai pengunjung lain.";
