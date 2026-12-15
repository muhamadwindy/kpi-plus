import "server-only";
import { and, asc, eq, isNotNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { writeAudit } from "@/lib/db/queries/audit";
import { approvalRoutes, employees, orgUnits, positions } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { suggestRoutes, validateRoute } from "@/lib/domain/routing";
import { MasterError } from "@/lib/master/server/common";

const a1 = alias(employees, "a1");
const a2 = alias(employees, "a2");

/** Pegawai aktif berposisi (calon penerima lembar) beserta rutenya di periode tersebut. */
export async function listRoutes(db: Db, periodId: number) {
  return db
    .select({
      employeeId: employees.id,
      nip: employees.nip,
      name: employees.name,
      position: positions.name,
      unit: orgUnits.name,
      routeId: approvalRoutes.id,
      approver1Id: approvalRoutes.approver1Id,
      approver1Name: a1.name,
      approver2Id: approvalRoutes.approver2Id,
      approver2Name: a2.name,
    })
    .from(employees)
    .innerJoin(positions, eq(positions.id, employees.positionId))
    .innerJoin(orgUnits, eq(orgUnits.id, positions.orgUnitId))
    .leftJoin(approvalRoutes, and(eq(approvalRoutes.employeeId, employees.id), eq(approvalRoutes.periodId, periodId)))
    .leftJoin(a1, eq(a1.id, approvalRoutes.approver1Id))
    .leftJoin(a2, eq(a2.id, approvalRoutes.approver2Id))
    .where(or(eq(employees.isActive, true), isNotNull(approvalRoutes.id)))
    .orderBy(asc(employees.nip));
}

export type RouteRow = Awaited<ReturnType<typeof listRoutes>>[number];

/** Pilihan atasan: pegawai aktif yang punya posisi. */
export async function approverOptions(db: Db) {
  const rows = await db
    .select({ id: employees.id, nip: employees.nip, name: employees.name, position: positions.name })
    .from(employees)
    .innerJoin(positions, eq(positions.id, employees.positionId))
    .where(eq(employees.isActive, true))
    .orderBy(asc(employees.name));
  return rows.map((r) => ({ value: String(r.id), label: `${r.name} · ${r.position}` }));
}

export async function saveRoute(
  db: Db,
  input: { periodId: number; employeeId: number; approver1Id: number | null; approver2Id: number | null },
  actorId: string,
) {
  const error = validateRoute(input.employeeId, input.approver1Id, input.approver2Id);
  if (error) throw new MasterError(error, input.approver1Id === null ? "approver2_id" : "approver1_id");

  const [existing] = await db
    .select()
    .from(approvalRoutes)
    .where(and(eq(approvalRoutes.periodId, input.periodId), eq(approvalRoutes.employeeId, input.employeeId)));
  const values = { approver1Id: input.approver1Id, approver2Id: input.approver2Id };

  if (existing) {
    await db.update(approvalRoutes).set(values).where(eq(approvalRoutes.id, existing.id));
  } else {
    await db.insert(approvalRoutes).values({ periodId: input.periodId, employeeId: input.employeeId, ...values });
  }
  await writeAudit(db, {
    actorId,
    entity: "approval-routes",
    entityId: `${input.periodId}:${input.employeeId}`,
    before: existing ? { approver1Id: existing.approver1Id, approver2Id: existing.approver2Id } : null,
    after: values,
  });
}

/**
 * Isi rute dari struktur organisasi. overwrite=false hanya mengisi pegawai yang belum punya rute.
 * Pegawai tanpa atasan (mis. direktur) dilewati.
 */
export async function autoFillRoutes(db: Db, periodId: number, overwrite: boolean, actorId: string) {
  const [units, people, existing] = await Promise.all([
    db.select({ id: orgUnits.id, level: orgUnits.level, parentId: orgUnits.parentId }).from(orgUnits),
    db
      .select({ id: employees.id, unitId: positions.orgUnitId, grade: positions.grade })
      .from(employees)
      .innerJoin(positions, eq(positions.id, employees.positionId))
      .where(eq(employees.isActive, true)),
    db.select({ employeeId: approvalRoutes.employeeId }).from(approvalRoutes).where(eq(approvalRoutes.periodId, periodId)),
  ]);

  const hasRoute = new Set(existing.map((r) => r.employeeId));
  const suggestions = suggestRoutes(units, people);
  const result = { filled: 0, kept: 0, noApprover: 0 };

  for (const person of people) {
    const s = suggestions.get(person.id)!;
    if (s.approver1Id === null) {
      result.noApprover++;
      continue;
    }
    if (hasRoute.has(person.id) && !overwrite) {
      result.kept++;
      continue;
    }
    await saveRoute(db, { periodId, employeeId: person.id, ...s }, actorId);
    result.filled++;
  }
  return result;
}
