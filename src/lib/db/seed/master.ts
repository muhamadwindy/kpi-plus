import { hashPassword } from "better-auth/crypto";
import type { OrgLevel, Perspective, Polarity, PositionGrade } from "@/lib/db/enums";
import { fromDateString } from "@/lib/db/convert";
import { readCsv } from "./csv";
import type { Db } from "@/lib/db/types";

/** Password semua akun demo. Disimpan di env supaya tidak ikut ter-commit. */
export function demoPassword() {
  const value = process.env.DEMO_PASSWORD;
  if (!value || value.length < 8) throw new Error("DEMO_PASSWORD belum diset (minimal 8 karakter).");
  return value;
}
export const ADMIN_EMAIL = "admin@banksulistiyo.id";

function lookup<T>(map: Map<string, T>, key: string, what: string): T {
  const value = map.get(key);
  if (value === undefined) throw new Error(`Seed: ${what} "${key}" tidak ditemukan`);
  return value;
}

export async function seedMaster(db: Db, dir: string) {
  const [unitRows, positionRows, employeeRows, kpiRows, mappingRows] = await Promise.all([
    readCsv(dir, "org_units.csv"),
    readCsv(dir, "positions.csv"),
    readCsv(dir, "employees.csv"),
    readCsv(dir, "kpi_master.csv"),
    readCsv(dir, "position_kpi.csv"),
  ]);

  // Unit bertingkat: sisipkan per level agar parent selalu sudah ada.
  const unitIds = new Map<string, number>();
  for (const level of ["DIREKTORAT", "DIVISI", "BAGIAN"] as const) {
    const rows = unitRows.filter((r) => r.level === level);
    if (rows.length === 0) continue;
    const inserted = await db.orgUnit.createManyAndReturn({
      select: { id: true, code: true },
      data: rows.map((r) => ({
        code: r.code,
        name: r.name,
        level: r.level as OrgLevel,
        parentId: r.parent_code ? lookup(unitIds, r.parent_code, "unit induk") : null,
      })),
    });
    for (const u of inserted) unitIds.set(u.code, u.id);
  }

  const positions = await db.position.createManyAndReturn({
    select: { id: true, code: true },
    data: positionRows.map((r) => ({
      code: r.code,
      name: r.name,
      orgUnitId: lookup(unitIds, r.org_unit_code, "unit"),
      grade: r.grade as PositionGrade,
    })),
  });
  const positionIds = new Map(positions.map((p) => [p.code, p.id]));

  const kpis = await db.kpiMaster.createManyAndReturn({
    select: { id: true, code: true },
    data: kpiRows.map((r) => ({
      code: r.code,
      name: r.name,
      perspective: r.perspective as Perspective,
      unit: r.unit,
      polarity: r.polarity as Polarity,
      defaultTarget: r.default_target ? Number(r.default_target) : null,
      description: r.description || null,
    })),
  });
  const kpiIds = new Map(kpis.map((k) => [k.code, k.id]));

  await db.positionKpi.createMany({
    data: mappingRows.map((r) => ({
      positionId: lookup(positionIds, r.position_code, "posisi"),
      kpiId: lookup(kpiIds, r.kpi_code, "KPI"),
      weight: Number(r.weight),
      target: Number(r.target),
    })),
  });

  // Satu akun login per pegawai, semua dengan password demo yang sama.
  const passwordHash = await hashPassword(demoPassword());
  const now = new Date();
  const users = employeeRows.map((r) => ({
    id: `usr_${r.nip.toLowerCase()}`,
    name: r.name,
    email: r.email.toLowerCase(),
    emailVerified: true,
    role: r.email.toLowerCase() === ADMIN_EMAIL ? "admin" : "user",
    createdAt: now,
    updatedAt: now,
  }));
  await db.user.createMany({ data: users });
  await db.account.createMany({
    data: users.map((u) => ({
      id: `acc_${u.id}`,
      accountId: u.id,
      providerId: "credential",
      userId: u.id,
      password: passwordHash,
      createdAt: now,
      updatedAt: now,
    })),
  });

  const employees = await db.employee.createManyAndReturn({
    select: { id: true, nip: true },
    data: employeeRows.map((r) => ({
      nip: r.nip,
      name: r.name,
      email: r.email.toLowerCase(),
      positionId: r.position_code ? lookup(positionIds, r.position_code, "posisi") : null,
      userId: `usr_${r.nip.toLowerCase()}`,
      isActive: r.is_active !== "false",
      joinDate: fromDateString(r.join_date),
    })),
  });
  const employeeIds = new Map(employees.map((e) => [e.nip, e.id]));

  return { employeeIds, adminUserId: users.find((u) => u.role === "admin")?.id ?? null };
}
