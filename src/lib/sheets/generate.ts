import "server-only";
import { num } from "@/lib/db/convert";
import { writeAudit } from "@/lib/db/queries/audit";
import { getPeriod } from "@/lib/db/queries/periods";
import { notify } from "@/lib/db/queries/notify";
import type { Db } from "@/lib/db/types";
import { isPeriodLocked } from "@/lib/domain/period";
import { checkWeights } from "@/lib/domain/weights";
import { nextStatus } from "@/lib/domain/workflow";
import { formatDate } from "@/lib/format";
import { MasterError } from "@/lib/master/server/common";

async function requirePeriod(db: Db, periodId: number) {
  const period = await getPeriod(db, periodId);
  if (!period) throw new MasterError("Periode tidak ditemukan");
  if (isPeriodLocked(period.status)) throw new MasterError("Periode sudah ditutup.");
  return period;
}

/** Pegawai yang berhak mendapat lembar: aktif, punya posisi, dan punya atasan 1 di rute periode ini. */
async function eligibleEmployees(db: Db, periodId: number, employeeId?: number) {
  const routes = await db.approvalRoute.findMany({
    select: {
      employeeId: true,
      approver1Id: true,
      approver2Id: true,
      employee: { select: { userId: true, positionId: true } },
    },
    where: {
      periodId,
      approver1Id: { not: null },
      employee: { isActive: true, positionId: { not: null }, ...(employeeId ? { id: employeeId } : {}) },
    },
  });
  return routes.map((r) => ({
    employeeId: r.employeeId,
    userId: r.employee.userId,
    positionId: r.employee.positionId!,
    approver1Id: r.approver1Id,
    approver2Id: r.approver2Id,
  }));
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

  const positionIds = [...new Set(targets.map((t) => t.positionId))];
  const templates = positionIds.length
    ? await db.positionKpi.findMany({
        include: { kpi: true },
        where: { positionId: { in: positionIds } },
        orderBy: { kpi: { code: "asc" } },
      })
    : [];

  const existing = await db.kpiSheet.findMany({
    select: { id: true, employeeId: true, status: true },
    where: { periodId },
  });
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
      positionId: t.positionId,
      approver1Id: t.approver1Id,
      approver2Id: t.approver2Id,
      status,
      score: null,
      gradeLabel: null,
    };

    let sheetId: number;
    if (current) {
      sheetId = current.id;
      await db.kpiSheet.update({ where: { id: sheetId }, data: values });
      await db.kpiSheetItem.deleteMany({ where: { sheetId } });
      result.regenerated++;
    } else {
      ({ id: sheetId } = await db.kpiSheet.create({
        select: { id: true },
        data: { periodId, employeeId: t.employeeId, ...values },
      }));
      result.created++;
    }

    const items = templates.filter((tpl) => tpl.positionId === t.positionId);
    if (items.length) {
      await db.kpiSheetItem.createMany({
        data: items.map((tpl) => ({
          sheetId,
          source: "MASTER" as const,
          kpiId: tpl.kpi.id,
          name: tpl.kpi.name,
          perspective: tpl.kpi.perspective,
          unit: tpl.kpi.unit,
          polarity: tpl.kpi.polarity,
          weight: tpl.weight,
          target: tpl.target,
        })),
      });
    }
    await db.approvalHistory.create({
      data: {
        sheetId,
        actorId,
        action: "GENERATE",
        fromStatus: current?.status ?? null,
        toStatus: status,
        note: current ? "Generate ulang" : null,
      },
    });
  }
  await writeAudit(db, { actorId, entity: "generate", entityId: periodId, before: null, after: { employeeId: employeeId ?? "semua", ...result } });
  return result;
}

/** Ringkasan untuk halaman preview admin. */
export async function getPreview(db: Db, periodId: number) {
  const rows = await db.kpiSheet.findMany({
    where: { periodId },
    select: {
      id: true,
      employeeId: true,
      status: true,
      employee: { select: { nip: true, name: true } },
      position: { select: { name: true, orgUnit: { select: { name: true } } } },
      approver1: { select: { name: true } },
      approver2: { select: { name: true } },
      // Item hanya dibutuhkan untuk lembar yang masih preview.
      items: {
        where: { sheet: { status: "PREVIEW" } },
        select: { name: true, perspective: true, unit: true, weight: true, target: true },
        orderBy: { id: "asc" },
      },
    },
    orderBy: { employee: { nip: "asc" } },
  });
  const sheets = rows.map((s) => ({
    id: s.id,
    employeeId: s.employeeId,
    status: s.status,
    nip: s.employee.nip,
    name: s.employee.name,
    position: s.position.name,
    unit: s.position.orgUnit.name,
    approver1: s.approver1?.name ?? null,
    approver2: s.approver2?.name ?? null,
    items: s.items.map((i) => ({ ...i, weight: num(i.weight), target: num(i.target) })),
  }));

  const preview = sheets
    .filter((s) => s.status === "PREVIEW")
    .map((s) => {
      // Aturan yang sama dengan saat pegawai submit, supaya lembar yang di-blast tidak langsung bermasalah.
      const check = checkWeights(s.items.map((i) => ({ source: "MASTER" as const, weight: i.weight })));
      const issues = s.items.length === 0 ? ["Posisi belum punya KPI"] : [...new Set(check.itemErrors.values())].concat(check.errors);
      return { ...s, weight: check.total, issues };
    });

  const counts: Record<string, number> = {};
  for (const s of sheets) counts[s.status] = (counts[s.status] ?? 0) + 1;

  // Pegawai aktif berposisi yang tidak akan mendapat lembar karena belum punya rute.
  const withSheet = new Set(sheets.map((s) => s.employeeId));
  const eligible = new Set((await eligibleEmployees(db, periodId)).map((e) => e.employeeId));
  const active = await db.employee.findMany({
    select: { id: true, nip: true, name: true },
    where: { isActive: true, positionId: { not: null } },
    orderBy: { nip: "asc" },
  });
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
  await db.kpiSheet.updateMany({ where: { id: { in: ids } }, data: { status } });
  await db.approvalHistory.createMany({
    data: ids.map((sheetId) => ({ sheetId, actorId, action: "BLAST" as const, fromStatus: "PREVIEW" as const, toStatus: status })),
  });

  const owners = await db.kpiSheet.findMany({
    select: { id: true, employee: { select: { userId: true } } },
    where: { id: { in: ids } },
  });
  await notify(
    db,
    owners.map((o) => ({
      userId: o.employee.userId,
      title: `Lembar KPI ${period.year} siap diisi`,
      body: `Isi realisasi dan bukti dukung sebelum ${formatDate(period.closeDate)}, lalu submit ke atasan.`,
      link: `/sheets/${o.id}`,
    })),
  );
  await writeAudit(db, { actorId, entity: "blast", entityId: periodId, before: null, after: { blasted: ids.length } });
  return { blasted: ids.length };
}
