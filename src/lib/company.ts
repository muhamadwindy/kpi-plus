import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";

export const COMPANY_TAG = "company";

/** Nilai saat profil belum diisi. Teks ditandai "-", bukan nama contoh yang nanti berganti. */
export const DEFAULT_COMPANY = {
  name: "-",
  tagline: null as string | null,
  description: null as string | null,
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
 * Ikut dirender ke shell statis, jadi nama, logo, dan warna brand tampil benar sejak awal tanpa berkedip.
 * Saat build database wajib ada (build sudah menjalankan migrate deploy); kalau gagal, build ikut gagal
 * supaya nilai bawaan tidak ikut tertanam di halaman.
 */
export async function getCompany(): Promise<Company> {
  try {
    return await loadCompany();
  } catch (err) {
    if (process.env.NEXT_PHASE === "phase-production-build") throw err;
    console.error("getCompany", err);
    return DEFAULT_COMPANY;
  }
}

const HEX = /^#[0-9a-f]{6}$/i;

/** CSS variable warna brand dari profil. Nilai divalidasi hex supaya tidak bisa menyisipkan CSS lain. */
export function brandCss(company: Pick<Company, "primaryColor" | "accentColor">) {
  const primary = HEX.test(company.primaryColor) ? company.primaryColor : DEFAULT_COMPANY.primaryColor;
  const accent = HEX.test(company.accentColor) ? company.accentColor : DEFAULT_COMPANY.accentColor;
  // Teks di atas warna brand: putih atau gelap, mana yang kontrasnya lebih tinggi (WCAG).
  const foreground = contrast(primary, "#ffffff") >= contrast(primary, "#111827") ? "oklch(0.99 0 0)" : "oklch(0.17 0.015 200)";
  // Mode gelap: warna utama dicerahkan agar tetap kontras di latar gelap.
  return `:root{--brand:${primary};--brand-accent:${accent}}html:not(.dark){--primary-foreground:${foreground}}.dark{--brand:oklch(from ${primary} max(l, 0.7) c h)}`;
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
