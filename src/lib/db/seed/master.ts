import { hashPassword } from "better-auth/crypto";
import {
  account,
  employees,
  kpiMaster,
  orgUnits,
  positionKpi,
  positions,
  user,
} from "@/lib/db/schema";
import type { Perspective, Polarity } from "@/lib/db/schema/enums";
import { readCsv } from "./csv";
import type { Db } from "@/lib/db/types";

export const DEMO_PASSWORD = "Demo123!";
export const ADMIN_EMAIL = "admin@banksulistiyo.id";

type Level = (typeof orgUnits.$inferInsert)["level"];
type Grade = (typeof positions.$inferInsert)["grade"];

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
    const inserted = await db
      .insert(orgUnits)
      .values(
        rows.map((r) => ({
          code: r.code,
          name: r.name,
          level: r.level as Level,
          parentId: r.parent_code ? lookup(unitIds, r.parent_code, "unit induk") : null,
        })),
      )
      .returning({ id: orgUnits.id, code: orgUnits.code });
    for (const u of inserted) unitIds.set(u.code, u.id);
  }

  const positionIds = new Map(
    (
      await db
        .insert(positions)
        .values(
          positionRows.map((r) => ({
            code: r.code,
            name: r.name,
            orgUnitId: lookup(unitIds, r.org_unit_code, "unit"),
            grade: r.grade as Grade,
          })),
        )
        .returning({ id: positions.id, code: positions.code })
    ).map((p) => [p.code, p.id]),
  );

  const kpiIds = new Map(
    (
      await db
        .insert(kpiMaster)
        .values(
          kpiRows.map((r) => ({
            code: r.code,
            name: r.name,
            perspective: r.perspective as Perspective,
            unit: r.unit,
            polarity: r.polarity as Polarity,
            defaultTarget: r.default_target ? Number(r.default_target) : null,
            description: r.description || null,
          })),
        )
        .returning({ id: kpiMaster.id, code: kpiMaster.code })
    ).map((k) => [k.code, k.id]),
  );

  await db.insert(positionKpi).values(
    mappingRows.map((r) => ({
      positionId: lookup(positionIds, r.position_code, "posisi"),
      kpiId: lookup(kpiIds, r.kpi_code, "KPI"),
      weight: Number(r.weight),
      target: Number(r.target),
    })),
  );

  // Satu akun login per pegawai, semua dengan password demo yang sama.
  const passwordHash = await hashPassword(DEMO_PASSWORD);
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
  await db.insert(user).values(users);
  await db.insert(account).values(
    users.map((u) => ({
      id: `acc_${u.id}`,
      accountId: u.id,
      providerId: "credential",
      userId: u.id,
      password: passwordHash,
      createdAt: now,
      updatedAt: now,
    })),
  );

  const employeeIds = new Map(
    (
      await db
        .insert(employees)
        .values(
          employeeRows.map((r) => ({
            nip: r.nip,
            name: r.name,
            email: r.email.toLowerCase(),
            positionId: r.position_code ? lookup(positionIds, r.position_code, "posisi") : null,
            userId: `usr_${r.nip.toLowerCase()}`,
            isActive: r.is_active !== "false",
            joinDate: r.join_date,
          })),
        )
        .returning({ id: employees.id, nip: employees.nip })
    ).map((e) => [e.nip, e.id]),
  );

  return { employeeIds, adminUserId: users.find((u) => u.role === "admin")?.id ?? null };
}
