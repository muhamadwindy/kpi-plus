import { z } from "zod";

// SVG sengaja tidak diterima: bisa berisi skrip.
export const IMAGE_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as const;
export const IMAGE_MAX_BYTES = 1024 * 1024;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter`)
    .transform((v) => v || null);

const optionalUrl = z
  .string()
  .trim()
  .max(200)
  .refine((v) => !v || /^https:\/\/[^\s]+$/.test(v), "Harus URL yang diawali https://")
  .transform((v) => v || null);

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Format warna #RRGGBB");

export const companySchema = z.object({
  name: z.string().trim().min(2, "Minimal 2 karakter").max(80),
  tagline: optionalText(120),
  description: optionalText(500),
  primaryColor: hex,
  accentColor: hex,
  address: optionalText(200),
  email: z
    .string()
    .trim()
    .max(120)
    .refine((v) => !v || z.email().safeParse(v).success, "Format email tidak valid")
    .transform((v) => v || null),
  phone: optionalText(40),
  ownerName: optionalText(80),
  ownerBio: optionalText(1000),
  githubUrl: optionalUrl,
  linkedinUrl: optionalUrl,
  portfolioUrl: optionalUrl,
});
export type CompanyInput = z.infer<typeof companySchema>;

/** URL gambar profil. Versi ada di path (bukan query string) agar gambar baru tidak tertahan cache. */
export const companyAsset = (kind: "logo" | "owner-photo", version: number) => `/api/company/${kind}-${version}`;

/** Validasi file gambar opsional; file kosong berarti tidak diganti. */
export function checkImage(file: FormDataEntryValue | null): { file: File | null; error?: string } {
  if (!(file instanceof File) || file.size === 0) return { file: null };
  if (!(file.type in IMAGE_TYPES)) return { file: null, error: "Format gambar harus PNG, JPG, atau WebP" };
  if (file.size > IMAGE_MAX_BYTES) return { file: null, error: "Ukuran gambar maksimal 1 MB" };
  return { file };
}
