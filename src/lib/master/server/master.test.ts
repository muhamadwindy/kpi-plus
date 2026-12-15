import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";
import { readCsv } from "@/lib/db/seed/csv";
import { getEntity, schemas } from "@/lib/master/entities";
import { createTestDb, SEED_DIR } from "@/test/db";
import { MasterError } from "./common";
import { toCsv } from "./files";
import { getHandler, importRows } from ".";

let db: Awaited<ReturnType<typeof createTestDb>>;
const ADMIN = "usr_bs9999";

beforeAll(async () => {
  db = await createTestDb();
});

describe("import data master", () => {
  it("file seed bisa di-import ulang: semua baris menjadi update", async () => {
    const rows = await readCsv(SEED_DIR, "positions.csv");
    const result = await importRows(db, "positions", rows, ADMIN);
    expect(result).toEqual({ ok: true, inserted: 0, updated: rows.length });
  });

  it("baris tidak valid membatalkan seluruh import dan menyebut nomor barisnya", async () => {
    const before = await db.$count(schema.kpiMaster);
    const result = await importRows(
      db,
      "kpi",
      [
        { code: "NEW-01", name: "KPI baru", perspective: "FINANSIAL", unit: "%", polarity: "HIGHER_BETTER" },
        { code: "NEW-02", name: "KPI salah", perspective: "LAINNYA", unit: "%", polarity: "HIGHER_BETTER" },
      ],
      ADMIN,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0].row).toBe(3);
    expect(await db.$count(schema.kpiMaster)).toBe(before);
  });

  it("referensi tidak ditemukan di tengah file me-rollback baris sebelumnya", async () => {
    const before = await db.$count(schema.positions);
    const result = await importRows(
      db,
      "positions",
      [
        { code: "P-BARU", name: "Posisi baru", org_unit_code: "BAG-KRT", grade: "STAF" },
        { code: "P-RUSAK", name: "Unit tidak ada", org_unit_code: "BAG-XXX", grade: "STAF" },
      ],
      ADMIN,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0].message).toMatch(/Baris 3: Unit "BAG-XXX"/);
    expect(await db.$count(schema.positions)).toBe(before);
  });

  it("unit induk diproses sebelum anaknya walau urutan file terbalik", async () => {
    const result = await importRows(
      db,
      "org-units",
      [
        { code: "BAG-BARU", name: "Bagian Baru", level: "BAGIAN", parent_code: "DIV-BARU" },
        { code: "DIV-BARU", name: "Divisi Baru", level: "DIVISI", parent_code: "DIR-BIS" },
      ],
      ADMIN,
    );
    expect(result).toEqual({ ok: true, inserted: 2, updated: 0 });
  });
});

describe("aturan per entitas", () => {
  it("menolak hierarki unit yang salah", async () => {
    const row = schemas["org-units"].parse({ code: "BAG-X", name: "X", level: "BAGIAN", parent_code: "DIR-BIS" });
    await expect(getHandler("org-units").save(db, row, null, ADMIN)).rejects.toThrow(/harus divisi/);
  });

  it("pegawai baru otomatis punya akun login, dan tercatat di audit log", async () => {
    const row = schemas.employees.parse({
      nip: "BS0100",
      name: "Pegawai Baru",
      email: "Pegawai.Baru@BankSulistiyo.id",
      position_code: "P-STAF-KRT",
      join_date: "2026-12-01",
    });
    await getHandler("employees").save(db, row, null, ADMIN);
    const [u] = await db.select().from(schema.user).where(eq(schema.user.email, "pegawai.baru@banksulistiyo.id"));
    expect(u?.role).toBe("user");
    const audits = await db.select().from(schema.auditLogs).where(eq(schema.auditLogs.entity, "employees"));
    expect(audits.at(-1)?.actorId).toBe(ADMIN);
  });

  it("email yang sudah dipakai ditolak dengan pesan pada field email", async () => {
    const row = schemas.employees.parse({
      nip: "BS0101",
      name: "Duplikat",
      email: "dewi.lestari@banksulistiyo.id",
      join_date: "2026-12-01",
    });
    const err = await getHandler("employees").save(db, row, null, ADMIN).catch((e) => e);
    expect(err).toBeInstanceOf(MasterError);
    expect(err.field).toBe("email");
  });

  it("pegawai yang sudah punya lembar KPI tidak bisa dihapus", async () => {
    const [dewi] = await db.select().from(schema.employees).where(eq(schema.employees.nip, "BS0008"));
    await expect(getHandler("employees").remove(db, dewi.id, ADMIN)).rejects.toThrow(/Nonaktifkan/);
  });

  it("kolom is_active yang tidak ada di file dianggap aktif, checkbox kosong dianggap nonaktif", () => {
    const base = { nip: "X1", name: "X", email: "x@x.id", join_date: "2026-01-01" };
    expect(schemas.employees.parse(base).is_active).toBe(true);
    expect(schemas.employees.parse({ ...base, is_active: "false" }).is_active).toBe(false);
  });
});

describe("export", () => {
  it("CSV memakai header seed dan menetralkan formula", () => {
    const csv = toCsv(getEntity("kpi")!, [
      { id: "1", code: "A", name: "=HYPERLINK(1)", perspective: "NASABAH", unit: "%", polarity: "HIGHER_BETTER", default_target: "", description: "a, b" },
    ]);
    const [header, line] = csv.replace("﻿", "").trim().split("\r\n");
    expect(header).toBe("code,name,perspective,unit,polarity,default_target,description");
    expect(line).toContain("'=HYPERLINK(1)");
    expect(line).toContain('"a, b"');
  });
});
