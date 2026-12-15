import "server-only";
import { and, asc, eq, inArray, isNotNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { notify } from "@/lib/db/queries/notify";
import {
  approvalHistory,
  approvalRoutes,
  employees,
  kpiMaster,
  kpiSheetItems,
  kpiSheets,
  orgUnits,
  periods,
  positionKpi,
  positions,
} from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { isPeriodLocked } from "@/lib/domain/period";
import { totalWeight } from "@/lib/domain/scoring";
import { nextStatus } from "@/lib/domain/workflow";
import { formatDate } from "@/lib/format";
import { MasterError } from "@/lib/master/server/common";

async function requirePeriod(db: Db, periodId: number) {
  const [period] = await db.select().from(periods).where(eq(periods.id, periodId));
  if (!period) throw new MasterError("Periode tidak ditemukan");
  if (isPeriodLocked(period.status)) throw new MasterError("Periode sudah ditutup.");
  return period;
}

/** Pegawai yang berhak mendapat lembar: aktif, punya posisi, dan punya atasan 1 di rute periode ini. */
async function eligibleEmployees(db: Db, periodId: number, employeeId?: number) {
  return db
    .select({
      employeeId: employees.id,
      userId: employees.userId,
      positionId: employees.positionId,
      approver1Id: approvalRoutes.approver1Id,
      approver2Id: approvalRoutes.approver2Id,
    })
    .from(employees)
    .innerJoin(
      approvalRoutes,
      and(eq(approvalRoutes.employeeId, employees.id), eq(approvalRoutes.periodId, periodId)),
    )
    .where(
      and(
        eq(employees.isActive, true),
        isNotNull(employees.positionId),
        isNotNull(approvalRoutes.approver1Id),
        employeeId ? eq(employees.id, employeeId) : undefined,
      ),
    );
}

/**
 * Buat lembar PREVIEW untuk pegawai yang berhak, atau generate ulang lembar yang masih PREVIEW.
 * Item disalin dari mapping posisi saat ini, sehingga perubahan master sesudahnya tidak memengaruhi lembar.
 */
export async function generateSheets(db: Db, periodId: number, actorId: string, employeeId?: number) {
  await requirePeriod(db, periodId);
  const targets = await eligibleEmployees(db, periodId, employeeId);
  if (employeeId && targets.length === 0) {
    throw new MasterError("Pegawai ini belum punya rute approval di periode ini, atau tidak aktif.");
  }

  const positionIds = [...new Set(targets.map((t) => t.positionId!))];
  const templates = positionIds.length
    ? await db
        .select({
          positionId: positionKpi.positionId,
          kpiId: kpiMaster.id,
          name: kpiMaster.name,
          perspective: kpiMaster.perspective,
          unit: kpiMaster.unit,
          polarity: kpiMaster.polarity,
          weight: positionKpi.weight,
          target: positionKpi.target,
        })
        .from(positionKpi)
        .innerJoin(kpiMaster, eq(kpiMaster.id, positionKpi.kpiId))
        .where(inArray(positionKpi.positionId, positionIds))
        .orderBy(asc(kpiMaster.code))
    : [];

  const existing = await db
    .select({ id: kpiSheets.id, employeeId: kpiSheets.employeeId, status: kpiSheets.status })
    .from(kpiSheets)
    .where(eq(kpiSheets.periodId, periodId));
  const existingBy = new Map(existing.map((s) => [s.employeeId, s]));

  const result = { created: 0, regenerated: 0, skipped: 0 };
  for (const t of targets) {
    const current = existingBy.get(t.employeeId) ?? null;
    if (current && current.status !== "PREVIEW") {
      result.skipped++; // sudah di-blast; perubahan lewat menu workflow
      continue;
    }
    const status = nextStatus(current?.status ?? null, "GENERATE", { hasApprover2: t.approver2Id !== null });
    const values = {
      positionId: t.positionId!,
      approver1Id: t.approver1Id,
      approver2Id: t.approver2Id,
      status,
      score: null,
      gradeLabel: null,
    };

    let sheetId: number;
    if (current) {
      sheetId = current.id;
      await db.update(kpiSheets).set(values).where(eq(kpiSheets.id, sheetId));
      await db.delete(kpiSheetItems).where(eq(kpiSheetItems.sheetId, sheetId));
      result.regenerated++;
    } else {
      [{ id: sheetId }] = await db
        .insert(kpiSheets)
        .values({ periodId, employeeId: t.employeeId, ...values })
        .returning({ id: kpiSheets.id });
      result.created++;
    }

    const items = templates.filter((tpl) => tpl.positionId === t.positionId);
    if (items.length) {
      await db.insert(kpiSheetItems).values(
        items.map((tpl) => ({
          sheetId,
          source: "MASTER" as const,
          kpiId: tpl.kpiId,
          name: tpl.name,
          perspective: tpl.perspective,
          unit: tpl.unit,
          polarity: tpl.polarity,
          weight: tpl.weight,
          target: tpl.target,
        })),
      );
    }
    await db.insert(approvalHistory).values({
      sheetId,
      actorId,
      action: "GENERATE",
      fromStatus: current?.status ?? null,
      toStatus: status,
      note: current ? "Generate ulang" : null,
    });
  }
  return result;
}

const owner = alias(employees, "owner");
const a1 = alias(employees, "a1");
const a2 = alias(employees, "a2");

/** Ringkasan untuk halaman preview admin. */
export async function getPreview(db: Db, periodId: number) {
  const sheets = await db
    .select({
      id: kpiSheets.id,
      employeeId: kpiSheets.employeeId,
      status: kpiSheets.status,
      nip: owner.nip,
      name: owner.name,
      position: positions.name,
      unit: orgUnits.name,
      approver1: a1.name,
      approver2: a2.name,
    })
    .from(kpiSheets)
    .innerJoin(owner, eq(owner.id, kpiSheets.employeeId))
    .innerJoin(positions, eq(positions.id, kpiSheets.positionId))
    .innerJoin(orgUnits, eq(orgUnits.id, positions.orgUnitId))
    .leftJoin(a1, eq(a1.id, kpiSheets.approver1Id))
    .leftJoin(a2, eq(a2.id, kpiSheets.approver2Id))
    .where(eq(kpiSheets.periodId, periodId))
    .orderBy(asc(owner.nip));

  const previewIds = sheets.filter((s) => s.status === "PREVIEW").map((s) => s.id);
  const items = previewIds.length
    ? await db
        .select({
          sheetId: kpiSheetItems.sheetId,
          name: kpiSheetItems.name,
          perspective: kpiSheetItems.perspective,
          unit: kpiSheetItems.unit,
          weight: kpiSheetItems.weight,
          target: kpiSheetItems.target,
        })
        .from(kpiSheetItems)
        .where(inArray(kpiSheetItems.sheetId, previewIds))
        .orderBy(asc(kpiSheetItems.id))
    : [];

  const preview = sheets
    .filter((s) => s.status === "PREVIEW")
    .map((s) => {
      const sheetItems = items.filter((i) => i.sheetId === s.id);
      const weight = totalWeight(sheetItems);
      const issues: string[] = [];
      if (sheetItems.length === 0) issues.push("Posisi belum punya KPI");
      else if (weight !== 100) issues.push(`Total bobot ${weight}, harus 100`);
      return { ...s, items: sheetItems, weight, issues };
    });

  const counts: Record<string, number> = {};
  for (const s of sheets) counts[s.status] = (counts[s.status] ?? 0) + 1;

  // Pegawai aktif berposisi yang tidak akan mendapat lembar karena belum punya rute.
  const withSheet = new Set(sheets.map((s) => s.employeeId));
  const eligible = new Set((await eligibleEmployees(db, periodId)).map((e) => e.employeeId));
  const active = await db
    .select({ id: employees.id, nip: employees.nip, name: employees.name })
    .from(employees)
    .where(and(eq(employees.isActive, true), isNotNull(employees.positionId)))
    .orderBy(asc(employees.nip));
  const notGenerated = active.filter((e) => eligible.has(e.id) && !withSheet.has(e.id));
  const withoutRoute = active.filter((e) => !eligible.has(e.id) && !withSheet.has(e.id));

  return { preview, counts, notGenerated, withoutRoute };
}

export type PreviewData = Awaited<ReturnType<typeof getPreview>>;

/** Pindahkan semua lembar PREVIEW ke SELF_ASSESSMENT dan kabari pemiliknya. Ditolak jika ada lembar bermasalah. */
export async function blastSheets(db: Db, periodId: number, actorId: string) {
  const period = await requirePeriod(db, periodId);
  if (period.status !== "OPEN") throw new MasterError("Buka periode terlebih dahulu sebelum blast.");

  const { preview } = await getPreview(db, periodId);
  if (preview.length === 0) throw new MasterError("Tidak ada lembar preview untuk di-blast.");
  const broken = preview.filter((s) => s.issues.length);
  if (broken.length) {
    throw new MasterError(`${broken.length} lembar masih bermasalah (mis. ${broken[0].name}: ${broken[0].issues[0]}). Perbaiki lalu generate ulang.`);
  }

  const ids = preview.map((s) => s.id);
  const status = nextStatus("PREVIEW", "BLAST", { hasApprover2: false });
  await db.update(kpiSheets).set({ status }).where(inArray(kpiSheets.id, ids));
  await db.insert(approvalHistory).values(
    ids.map((sheetId) => ({ sheetId, actorId, action: "BLAST" as const, fromStatus: "PREVIEW" as const, toStatus: status })),
  );

  const owners = await db
    .select({ sheetId: kpiSheets.id, userId: employees.userId })
    .from(kpiSheets)
    .innerJoin(employees, eq(employees.id, kpiSheets.employeeId))
    .where(inArray(kpiSheets.id, ids));
  await notify(
    db,
    owners.map((o) => ({
      userId: o.userId,
      title: `Lembar KPI ${period.year} siap diisi`,
      body: `Isi realisasi dan bukti dukung sebelum ${formatDate(period.closeDate)}, lalu submit ke atasan.`,
      link: `/sheets/${o.sheetId}`,
    })),
  );
  return { blasted: ids.length };
}
