import { z } from "zod";

const isoDate = (label: string) => z.iso.date(`${label} harus berformat YYYY-MM-DD`);
const optionalId = z
  .string()
  .optional()
  .transform((v) => (v ? Number(v) : null))
  .pipe(z.number().int().positive().nullable());
const requiredId = (label: string) => z.coerce.number({ error: `${label} wajib dipilih` }).int().positive(`${label} wajib dipilih`);

export const periodSchema = z
  .object({
    year: z.coerce.number({ error: "Tahun harus angka" }).int().min(2000, "Tahun tidak valid").max(2100, "Tahun tidak valid"),
    name: z.string().trim().min(1, "Nama wajib diisi").max(100),
    open_date: isoDate("Tanggal buka"),
    close_date: isoDate("Tanggal tutup"),
  })
  .refine((d) => d.close_date >= d.open_date, { path: ["close_date"], message: "Tanggal tutup harus setelah tanggal buka" });

export const routeSchema = z.object({
  approver1_id: optionalId,
  approver2_id: optionalId,
});

export const delegationSchema = z
  .object({
    approver_id: requiredId("Atasan"),
    delegate_id: requiredId("Pengganti"),
    start_date: isoDate("Tanggal mulai"),
    end_date: isoDate("Tanggal selesai"),
  })
  .refine((d) => d.end_date >= d.start_date, { path: ["end_date"], message: "Tanggal selesai harus setelah tanggal mulai" })
  .refine((d) => d.approver_id !== d.delegate_id, { path: ["delegate_id"], message: "Pengganti tidak boleh diri sendiri" });
