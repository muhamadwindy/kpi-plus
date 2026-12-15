import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { db } from "@/lib/db";

export const COMPANY_TAG = "company";

export const DEFAULT_COMPANY = {
  name: "Bank Sulistiyo",
  tagline: "Kinerja terukur, tumbuh bersama" as string | null,
  description: "Bank fiktif untuk studi kasus aplikasi manajemen KPI pegawai." as string | null,
  primaryColor: "#0f6e6e",
  accentColor: "#e0a526",
  address: null as string | null,
  email: null as string | null,
  phone: null as string | null,
  ownerName: null as string | null,
  ownerBio: null as string | null,
  githubUrl: null as string | null,
  linkedinUrl: null as string | null,
  portfolioUrl: null as string | null,
  hasLogo: false,
  hasOwnerPhoto: false,
  version: 0,
};
export type Company = typeof DEFAULT_COMPANY;

async function loadCompany(): Promise<Company> {
  "use cache";
  cacheTag(COMPANY_TAG);
  cacheLife("max");
  const row = await db.companyProfile.findFirst({ orderBy: { id: "asc" } });
  if (!row) return DEFAULT_COMPANY;
  return {
    name: row.name,
    tagline: row.tagline,
    description: row.description,
    primaryColor: row.primaryColor,
    accentColor: row.accentColor,
    address: row.address,
    email: row.email,
    phone: row.phone,
    ownerName: row.ownerName,
    ownerBio: row.ownerBio,
    githubUrl: row.githubUrl,
    linkedinUrl: row.linkedinUrl,
    portfolioUrl: row.portfolioUrl,
    hasLogo: Boolean(row.logoUrl),
    hasOwnerPhoto: Boolean(row.ownerPhotoUrl),
    // Dipakai sebagai penanda versi di URL gambar agar logo baru tidak tertahan cache browser.
    version: Date.now(),
  };
}

/**
 * Profil perusahaan (satu baris). Di-cache sampai admin menyimpan perubahan (updateTag).
 * `connection()` memastikan tidak dijalankan saat build, ketika database belum tentu tersedia.
 */
export async function getCompany(): Promise<Company> {
  await connection();
  try {
    return await loadCompany();
  } catch (err) {
    console.error("getCompany", err);
    return DEFAULT_COMPANY;
  }
}

const HEX = /^#[0-9a-f]{6}$/i;

/** CSS variable warna brand dari profil. Nilai divalidasi hex supaya tidak bisa menyisipkan CSS lain. */
export function brandCss(company: Pick<Company, "primaryColor" | "accentColor">) {
  const primary = HEX.test(company.primaryColor) ? company.primaryColor : DEFAULT_COMPANY.primaryColor;
  const accent = HEX.test(company.accentColor) ? company.accentColor : DEFAULT_COMPANY.accentColor;
  // Mode gelap: warna utama dicerahkan agar tetap kontras di latar gelap.
  return `:root{--brand:${primary};--brand-accent:${accent}}.dark{--brand:oklch(from ${primary} max(l, 0.7) c h)}`;
}
