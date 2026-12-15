import { z } from "zod";

// Angka dari input form: string kosong = belum diisi (null). Koma desimal ala Indonesia diterima.
const decimal = (label: string) =>
  z
    .union([z.number(), z.string()])
    .transform((v, ctx) => {
      const n = typeof v === "number" ? v : Number(v.trim().replace(",", "."));
      if (typeof v === "string" && v.trim() === "") {
        ctx.addIssue({ code: "custom", message: `${label} wajib diisi` });
        return z.NEVER;
      }
      if (!Number.isFinite(n)) {
        ctx.addIssue({ code: "custom", message: `${label} harus angka` });
        return z.NEVER;
      }
      return n;
    });

const optionalDecimal = (label: string) =>
  z.union([z.null(), z.number(), z.string()]).transform((v, ctx) => {
    if (v === null || (typeof v === "string" && v.trim() === "")) return null;
    const n = typeof v === "number" ? v : Number(v.trim().replace(",", "."));
    if (!Number.isFinite(n) || n < 0) {
      ctx.addIssue({ code: "custom", message: `${label} harus angka 0 atau lebih` });
      return z.NEVER;
    }
    return n;
  });

const masterItem = z.object({
  id: z.number().int().positive(),
  source: z.literal("MASTER"),
  weight: decimal("Bobot"),
  actual: optionalDecimal("Realisasi"),
});

const customItem = z.object({
  // Item custom baru belum punya id.
  id: z.number().int().positive().nullable(),
  source: z.literal("CUSTOM"),
  name: z.string().trim().min(3, "Nama indikator minimal 3 karakter").max(200),
  perspective: z.enum(["FINANSIAL", "NASABAH", "PROSES", "PEMBELAJARAN"], { error: "Pilih perspektif" }),
  unit: z.string().trim().min(1, "Satuan wajib diisi").max(30),
  polarity: z.enum(["HIGHER_BETTER", "LOWER_BETTER"], { error: "Pilih polaritas" }),
  weight: decimal("Bobot"),
  target: decimal("Target").pipe(z.number().positive("Target harus lebih dari 0")),
  actual: optionalDecimal("Realisasi"),
});

export const sheetItemSchema = z.discriminatedUnion("source", [masterItem, customItem]);
export const sheetItemsSchema = z.array(sheetItemSchema).max(30, "Maksimal 30 indikator per lembar");

export type SheetItemInput = z.infer<typeof sheetItemSchema>;

export const EVIDENCE_MAX_BYTES = 4 * 1024 * 1024;
export const EVIDENCE_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};
