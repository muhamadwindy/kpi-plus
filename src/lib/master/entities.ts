// Definisi data master yang dipakai bersama oleh tabel, form, import, dan export.
// Nama field = header CSV di folder seed/, jadi file seed bisa langsung di-import.
import { z } from "zod";

export const ORG_LEVELS = ["DIREKTORAT", "DIVISI", "BAGIAN"] as const;
export const GRADES = ["STAF", "KABAG", "KADIV", "DIREKTUR"] as const;
export const PERSPECTIVES = ["FINANSIAL", "NASABAH", "PROSES", "PEMBELAJARAN"] as const;
export const POLARITIES = ["HIGHER_BETTER", "LOWER_BETTER"] as const;

export const PERSPECTIVE_LABEL: Record<(typeof PERSPECTIVES)[number], string> = {
  FINANSIAL: "Finansial",
  NASABAH: "Nasabah",
  PROSES: "Proses Internal",
  PEMBELAJARAN: "Pembelajaran & Pertumbuhan",
};
export const POLARITY_LABEL: Record<(typeof POLARITIES)[number], string> = {
  HIGHER_BETTER: "Makin tinggi makin baik",
  LOWER_BETTER: "Makin rendah makin baik",
};

/** Sumber pilihan dropdown yang diambil dari DB. */
export type OptionSource = "orgUnits" | "positions" | "kpis";
export type Option = { value: string; label: string };
export type OptionMap = Partial<Record<OptionSource, Option[]>>;

export type FieldDef = {
  name: string;
  label: string;
  type: "text" | "number" | "date" | "select" | "boolean";
  required?: boolean;
  options?: readonly Option[] | OptionSource;
  placeholder?: string;
};

const enumOptions = (values: readonly string[], labels?: Record<string, string>) =>
  values.map((v) => ({ value: v, label: labels?.[v] ?? v }));

// --- Skema Zod untuk satu baris (dari form maupun file). Semua input awalnya string. ---

const text = (label: string) => z.string().trim().min(1, `${label} wajib diisi`).max(200, `${label} terlalu panjang`);
const code = (label: string) =>
  text(label)
    .max(40)
    .regex(/^[A-Za-z0-9._-]+$/, `${label} hanya boleh huruf, angka, titik, minus, garis bawah`)
    .transform((v) => v.toUpperCase());
const optionalText = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((v) => (v ? v : null));
const optionalCode = optionalText.transform((v) => (v ? v.toUpperCase() : null));
const decimal = (label: string, opts: { min?: number; max?: number } = {}) =>
  z
    .string()
    .trim()
    .min(1, `${label} wajib diisi`)
    .transform((v) => Number(v.replace(",", ".")))
    .pipe(
      z
        .number({ error: `${label} harus berupa angka` })
        .min(opts.min ?? 0, `${label} minimal ${opts.min ?? 0}`)
        .max(opts.max ?? Number.MAX_SAFE_INTEGER, `${label} maksimal ${opts.max}`),
    );
const optionalDecimal = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? Number(v.replace(",", ".")) : null))
  .pipe(z.number({ error: "Harus berupa angka" }).min(0).nullable());
const isoDate = (label: string) => z.iso.date(`${label} harus berformat YYYY-MM-DD`);
// Kolom tidak ada → true. Form mengirim input hidden "false" sebelum checkbox, jadi tidak dicentang → false.
const bool = z
  .string()
  .optional()
  .transform((v) => v === undefined || !["false", "0", "tidak", "no", ""].includes(v.trim().toLowerCase()));

export const schemas = {
  "org-units": z.object({
    code: code("Kode"),
    name: text("Nama"),
    level: z.enum(ORG_LEVELS, { error: "Level tidak valid" }),
    parent_code: optionalCode,
  }),
  positions: z.object({
    code: code("Kode"),
    name: text("Nama"),
    org_unit_code: code("Unit"),
    grade: z.enum(GRADES, { error: "Grade tidak valid" }),
  }),
  employees: z.object({
    nip: code("NIP"),
    name: text("Nama"),
    email: z
      .email("Format email tidak valid")
      .transform((v) => v.toLowerCase()),
    position_code: optionalCode,
    join_date: isoDate("Tanggal masuk"),
    is_active: bool,
  }),
  kpi: z.object({
    code: code("Kode"),
    name: text("Nama"),
    perspective: z.enum(PERSPECTIVES, { error: "Perspektif tidak valid" }),
    unit: text("Satuan").max(30),
    polarity: z.enum(POLARITIES, { error: "Polaritas tidak valid" }),
    default_target: optionalDecimal,
    description: optionalText,
  }),
  "position-kpi": z.object({
    position_code: code("Posisi"),
    kpi_code: code("KPI"),
    weight: decimal("Bobot", { min: 0.01, max: 100 }),
    target: decimal("Target"),
  }),
} as const;

export type EntityKey = keyof typeof schemas;
export type EntityRow<K extends EntityKey> = z.output<(typeof schemas)[K]>;

export type EntityDef = {
  key: EntityKey;
  label: string;
  singular: string;
  description: string;
  fields: FieldDef[];
  /** Nama file CSV di folder seed/, sekaligus nama file export. */
  file: string;
};

export const ENTITIES: EntityDef[] = [
  {
    key: "org-units",
    label: "Unit Organisasi",
    singular: "unit",
    description: "Struktur bertingkat Direktorat → Divisi → Bagian.",
    file: "org_units",
    fields: [
      { name: "code", label: "Kode", type: "text", required: true, placeholder: "DIV-KRD" },
      { name: "name", label: "Nama", type: "text", required: true },
      { name: "level", label: "Level", type: "select", required: true, options: enumOptions(ORG_LEVELS) },
      { name: "parent_code", label: "Unit induk", type: "select", options: "orgUnits" },
    ],
  },
  {
    key: "positions",
    label: "Posisi",
    singular: "posisi",
    description: "Jabatan di setiap unit beserta grade-nya.",
    file: "positions",
    fields: [
      { name: "code", label: "Kode", type: "text", required: true, placeholder: "P-STAF-KRT" },
      { name: "name", label: "Nama", type: "text", required: true },
      { name: "org_unit_code", label: "Unit", type: "select", required: true, options: "orgUnits" },
      { name: "grade", label: "Grade", type: "select", required: true, options: enumOptions(GRADES) },
    ],
  },
  {
    key: "employees",
    label: "Pegawai",
    singular: "pegawai",
    description: "Pegawai dan akun login-nya. Pegawai baru mendapat password awal Demo123!.",
    file: "employees",
    fields: [
      { name: "nip", label: "NIP", type: "text", required: true, placeholder: "BS0029" },
      { name: "name", label: "Nama", type: "text", required: true },
      { name: "email", label: "Email", type: "text", required: true },
      { name: "position_code", label: "Posisi", type: "select", options: "positions" },
      { name: "join_date", label: "Tanggal masuk", type: "date", required: true },
      { name: "is_active", label: "Aktif", type: "boolean" },
    ],
  },
  {
    key: "kpi",
    label: "Master KPI",
    singular: "KPI",
    description: "Indikator kinerja dengan perspektif Balanced Scorecard.",
    file: "kpi_master",
    fields: [
      { name: "code", label: "Kode", type: "text", required: true, placeholder: "FIN-06" },
      { name: "name", label: "Nama", type: "text", required: true },
      {
        name: "perspective",
        label: "Perspektif",
        type: "select",
        required: true,
        options: enumOptions(PERSPECTIVES, PERSPECTIVE_LABEL),
      },
      { name: "unit", label: "Satuan", type: "text", required: true, placeholder: "%, Rp juta, hari" },
      { name: "polarity", label: "Polaritas", type: "select", required: true, options: enumOptions(POLARITIES, POLARITY_LABEL) },
      { name: "default_target", label: "Target default", type: "number" },
      { name: "description", label: "Deskripsi", type: "text" },
    ],
  },
  {
    key: "position-kpi",
    label: "Mapping Posisi → KPI",
    singular: "mapping",
    description: "Bobot dan target KPI per posisi. Total bobot setiap posisi harus 100.",
    file: "position_kpi",
    fields: [
      { name: "position_code", label: "Posisi", type: "select", required: true, options: "positions" },
      { name: "kpi_code", label: "KPI", type: "select", required: true, options: "kpis" },
      { name: "weight", label: "Bobot (%)", type: "number", required: true },
      { name: "target", label: "Target", type: "number", required: true },
    ],
  },
];

export function getEntity(key: string): EntityDef | undefined {
  return ENTITIES.find((e) => e.key === key);
}

export function isEntityKey(key: string): key is EntityKey {
  return key in schemas;
}
