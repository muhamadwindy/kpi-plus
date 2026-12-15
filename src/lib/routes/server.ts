import "server-only";
import { writeAudit } from "@/lib/db/queries/audit";
import type { Db } from "@/lib/db/types";
import { suggestRoutes, validateRoute } from "@/lib/domain/routing";
import { MasterError } from "@/lib/master/server/common";

/** Pegawai berposisi (calon penerima lembar) beserta rutenya di periode tersebut. Pegawai nonaktif hanya muncul bila sudah punya rute. */
export async function listRoutes(db: Db, periodId: number) {
  const rows = await db.employee.findMany({
    where: {
      positionId: { not: null },
      OR: [{ isActive: true }, { routes: { some: { periodId } } }],
    },
    include: {
      position: { select: { name: true, orgUnit: { select: { name: true } } } },
      routes: {
        where: { periodId },
        include: { approver1: { select: { name: true } }, approver2: { select: { name: true } } },
      },
    },
    orderBy: { nip: "asc" },
  });
  return rows.map((e) => {
    const route = e.routes[0] ?? null;
    return {
      employeeId: e.id,
      nip: e.nip,
      name: e.name,
      position: e.position!.name,
      unit: e.position!.orgUnit.name,
      routeId: route?.id ?? null,
      approver1Id: route?.approver1Id ?? null,
      approver1Name: route?.approver1?.name ?? null,
      approver2Id: route?.approver2Id ?? null,
      approver2Name: route?.approver2?.name ?? null,
    };
  });
}

export type RouteRow = Awaited<ReturnType<typeof listRoutes>>[number];

/** Pilihan atasan: pegawai aktif yang punya posisi. */
export async function approverOptions(db: Db) {
  const rows = await db.employee.findMany({
    select: { id: true, name: true, position: { select: { name: true } } },
    where: { isActive: true, positionId: { not: null } },
    orderBy: { name: "asc" },
  });
  return rows.map((r) => ({ value: String(r.id), label: `${r.name} · ${r.position!.name}` }));
}

export async function saveRoute(
  db: Db,
  input: { periodId: number; employeeId: number; approver1Id: number | null; approver2Id: number | null },
  actorId: string,
) {
  const error = validateRoute(input.employeeId, input.approver1Id, input.approver2Id);
  if (error) throw new MasterError(error, input.approver1Id === null ? "approver2_id" : "approver1_id");

  const key = { periodId_employeeId: { periodId: input.periodId, employeeId: input.employeeId } };
  const existing = await db.approvalRoute.findUnique({ where: key });
  const values = { approver1Id: input.approver1Id, approver2Id: input.approver2Id };

  await db.approvalRoute.upsert({
    where: key,
    update: values,
    create: { periodId: input.periodId, employeeId: input.employeeId, ...values },
  });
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
  const [units, employees, existing] = await Promise.all([
    db.orgUnit.findMany({ select: { id: true, level: true, parentId: true } }),
    db.employee.findMany({
      select: { id: true, position: { select: { orgUnitId: true, grade: true } } },
      where: { isActive: true, positionId: { not: null } },
    }),
    db.approvalRoute.findMany({ select: { employeeId: true }, where: { periodId } }),
  ]);
  const people = employees.map((e) => ({ id: e.id, unitId: e.position!.orgUnitId, grade: e.position!.grade }));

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
