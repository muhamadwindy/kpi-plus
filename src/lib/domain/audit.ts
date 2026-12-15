export const AUDIT_ENTITY_LABEL: Record<string, string> = {
  "org-units": "Unit organisasi",
  positions: "Posisi",
  employees: "Pegawai",
  kpi: "Master KPI",
  "position-kpi": "Mapping posisi–KPI",
  periods: "Periode",
  "approval-routes": "Rute approval",
  delegations: "Delegasi",
  generate: "Generate lembar",
  blast: "Blast lembar",
  "kpi-sheets": "Lembar KPI",
  "company-profile": "Profil perusahaan",
  "reset-demo": "Reset demo",
};

export type AuditKind = "create" | "update" | "delete";

export function auditKind(before: unknown, after: unknown): AuditKind {
  if (before === null || before === undefined) return "create";
  if (after === null || after === undefined) return "delete";
  return "update";
}

export type FieldChange = { field: string; before: string; after: string };

const show = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v));

/** Daftar field yang berubah. Untuk create/delete, semua field ditampilkan di satu sisi. */
export function auditChanges(before: unknown, after: unknown): FieldChange[] {
  const b = (before && typeof before === "object" ? before : {}) as Record<string, unknown>;
  const a = (after && typeof after === "object" ? after : {}) as Record<string, unknown>;
  const fields = [...new Set([...Object.keys(b), ...Object.keys(a)])];
  return fields
    .filter((f) => show(b[f]) !== show(a[f]))
    .map((field) => ({ field, before: show(b[field]), after: show(a[field]) }));
}
