import { eq } from "drizzle-orm";
import {
  approvalHistory,
  approvalRoutes,
  employees,
  kpiMaster,
  kpiSheetItems,
  kpiSheets,
  notifications,
  periods,
  positionKpi,
} from "@/lib/db/schema";
import type { SheetStatus } from "@/lib/db/schema/enums";
import { gradeLabel, scoreItem, sheetScore } from "@/lib/domain/scoring";
import { readCsv } from "./csv";
import { createRandom } from "./random";
import type { Db } from "@/lib/db/types";

const RANDOM_SEED = 20260101;

// Status 2026 yang sengaja dipilih supaya akun demo langsung punya sesuatu untuk dicoba.
const STATUS_OVERRIDES: Record<string, SheetStatus> = {
  BS0008: "SELF_ASSESSMENT", // Dewi (staf): bisa langsung mengisi
  BS0021: "APPROVAL_1", // antrean Budi sebagai atasan 1
  BS0007: "APPROVAL_1", // lembar Budi sendiri, antrean Rina sebagai atasan 1
  BS0028: "APPROVAL_2", // antrean Rina sebagai atasan 2
  BS0022: "REJECTED",
};
const STATUS_CYCLE: SheetStatus[] = ["DONE", "APPROVAL_1", "SELF_ASSESSMENT", "DONE", "APPROVAL_2", "REJECTED", "DONE"];

const REJECT_REASONS = [
  "Bukti dukung realisasi belum dilampirkan.",
  "Realisasi penyaluran kredit tidak sesuai laporan bulanan, mohon dicek ulang.",
  "Angka realisasi belum diverifikasi dengan data sistem.",
];

type Route = { employeeId: number; approver1Id: number | null; approver2Id: number | null };
type Template = Awaited<ReturnType<typeof loadTemplates>> extends Map<number, infer T> ? T : never;

const at = (iso: string, addDays = 0) => {
  const d = new Date(`${iso}T09:00:00+07:00`);
  d.setUTCDate(d.getUTCDate() + Math.round(addDays));
  return d;
};

async function loadTemplates(db: Db) {
  const rows = await db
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
    .orderBy(positionKpi.id);
  const byPosition = new Map<number, typeof rows>();
  for (const r of rows) byPosition.set(r.positionId, [...(byPosition.get(r.positionId) ?? []), r]);
  return byPosition;
}

function roundActual(value: number, target: number) {
  return Number.isInteger(target) && target >= 10 ? Math.round(value) : Math.round(value * 100) / 100;
}

export async function seedTransactions(
  db: Db,
  dir: string,
  employeeIds: Map<string, number>,
  adminUserId: string | null,
) {
  const rng = createRandom(RANDOM_SEED);

  const [p2025, p2026] = await db
    .insert(periods)
    .values([
      { year: 2025, name: "Penilaian KPI 2025", openDate: "2025-01-15", closeDate: "2025-12-31", status: "CLOSED" },
      { year: 2026, name: "Penilaian KPI 2026", openDate: "2026-01-15", closeDate: "2026-12-31", status: "OPEN" },
    ])
    .returning();

  // CSV hanya berisi rute 2026; rute 2025 diasumsikan sama.
  const routeRows = (await readCsv(dir, "approval_routes.csv")).filter((r) => r.period_year === "2026");
  const nipOf = new Map([...employeeIds].map(([nip, id]) => [id, nip]));
  const routes: Route[] = routeRows.map((r) => ({
    employeeId: employeeIds.get(r.employee_nip)!,
    approver1Id: r.approver1_nip ? employeeIds.get(r.approver1_nip)! : null,
    approver2Id: r.approver2_nip ? employeeIds.get(r.approver2_nip)! : null,
  }));
  await db
    .insert(approvalRoutes)
    .values([p2025, p2026].flatMap((p) => routes.map((r) => ({ ...r, periodId: p.id }))));

  const people = await db
    .select({ id: employees.id, name: employees.name, positionId: employees.positionId, userId: employees.userId })
    .from(employees);
  const person = new Map(people.map((p) => [p.id, p]));
  const userOf = (employeeId: number | null) => (employeeId ? (person.get(employeeId)?.userId ?? null) : null);
  const templates = await loadTemplates(db);

  type Plan = {
    periodId: number;
    year: number;
    route: Route;
    status: SheetStatus;
    items: (Template[number] & { actual: number | null })[];
  };
  const plans: Plan[] = [];

  for (const [period, index] of [
    [p2025, 0],
    [p2026, 1],
  ] as const) {
    routes.forEach((route, i) => {
      const emp = person.get(route.employeeId)!;
      const items = emp.positionId ? templates.get(emp.positionId) : undefined;
      if (!items?.length) return;

      let status: SheetStatus =
        period.year === 2025 ? "DONE" : (STATUS_OVERRIDES[nipOf.get(route.employeeId)!] ?? STATUS_CYCLE[i % STATUS_CYCLE.length]);
      if (status === "APPROVAL_2" && !route.approver2Id) status = "DONE";

      // Performa 2025 sedikit di bawah 2026 agar grafik tren terlihat naik.
      const performance = rng.between(0.86, 1.14) - (index === 0 ? 0.04 : 0);
      const filled = status !== "SELF_ASSESSMENT";
      plans.push({
        periodId: period.id,
        year: period.year,
        route,
        status,
        items: items.map((t) => {
          const factor = performance * rng.between(0.92, 1.08);
          const raw = t.polarity === "HIGHER_BETTER" ? t.target * factor : t.target / factor;
          return { ...t, actual: filled ? roundActual(raw, t.target) : null };
        }),
      });
    });
  }

  const sheetValues = plans.map((plan) => {
    const emp = person.get(plan.route.employeeId)!;
    const score = sheetScore(plan.items);
    const submitted = plan.status !== "SELF_ASSESSMENT";
    return {
      periodId: plan.periodId,
      employeeId: plan.route.employeeId,
      positionId: emp.positionId!,
      approver1Id: plan.route.approver1Id,
      approver2Id: plan.route.approver2Id,
      status: plan.status,
      score,
      gradeLabel: score === null ? null : gradeLabel(score),
      submittedAt: submitted ? at(`${plan.year}-11-03`, rng.between(0, 18)) : null,
    };
  });
  const sheets = await db
    .insert(kpiSheets)
    .values(sheetValues)
    .returning({ id: kpiSheets.id, periodId: kpiSheets.periodId, employeeId: kpiSheets.employeeId, submittedAt: kpiSheets.submittedAt });
  const sheetIdOf = new Map(sheets.map((s) => [`${s.periodId}:${s.employeeId}`, s]));

  const itemValues: (typeof kpiSheetItems.$inferInsert)[] = [];
  const historyValues: (typeof approvalHistory.$inferInsert)[] = [];
  const notificationValues: (typeof notifications.$inferInsert)[] = [];

  plans.forEach((plan, planIndex) => {
    const sheet = sheetIdOf.get(`${plan.periodId}:${plan.route.employeeId}`)!;
    const ownerUser = userOf(plan.route.employeeId);
    const ownerName = person.get(plan.route.employeeId)!.name;
    const reason = REJECT_REASONS[planIndex % REJECT_REASONS.length];

    plan.items.forEach((item, idx) => {
      const { achievement, score } = scoreItem(item);
      itemValues.push({
        sheetId: sheet.id,
        kpiId: item.kpiId,
        source: "MASTER",
        name: item.name,
        perspective: item.perspective,
        unit: item.unit,
        polarity: item.polarity,
        weight: item.weight,
        target: item.target,
        actual: item.actual,
        achievement,
        score,
        reviewerNote: plan.status === "REJECTED" && idx === 0 ? "Mohon lampirkan bukti dukung untuk item ini." : null,
      });
    });

    const generatedAt = at(`${plan.year}-01-10`);
    const blastAt = at(`${plan.year}-01-15`);
    const history = (h: Omit<typeof approvalHistory.$inferInsert, "sheetId">) =>
      historyValues.push({ sheetId: sheet.id, ...h });

    history({ action: "GENERATE", actorId: adminUserId, fromStatus: null, toStatus: "PREVIEW", createdAt: generatedAt });
    history({ action: "BLAST", actorId: adminUserId, fromStatus: "PREVIEW", toStatus: "SELF_ASSESSMENT", createdAt: blastAt });

    const submittedAt = sheet.submittedAt;
    if (submittedAt) {
      history({ action: "SUBMIT", actorId: ownerUser, fromStatus: "SELF_ASSESSMENT", toStatus: "APPROVAL_1", createdAt: submittedAt });
    }
    const approved1At = submittedAt ? at(submittedAt.toISOString().slice(0, 10), rng.between(2, 8)) : null;
    if (approved1At && plan.status === "REJECTED") {
      history({
        action: "REJECT",
        actorId: userOf(plan.route.approver1Id),
        fromStatus: "APPROVAL_1",
        toStatus: "REJECTED",
        note: reason,
        createdAt: approved1At,
      });
    }
    if (approved1At && (plan.status === "APPROVAL_2" || plan.status === "DONE")) {
      const next = plan.route.approver2Id ? "APPROVAL_2" : "DONE";
      history({ action: "APPROVE", actorId: userOf(plan.route.approver1Id), fromStatus: "APPROVAL_1", toStatus: next, createdAt: approved1At });
      if (plan.status === "DONE" && plan.route.approver2Id) {
        history({
          action: "APPROVE",
          actorId: userOf(plan.route.approver2Id),
          fromStatus: "APPROVAL_2",
          toStatus: "DONE",
          createdAt: at(approved1At.toISOString().slice(0, 10), rng.between(1, 6)),
        });
      }
    }

    // Notifikasi hanya untuk periode berjalan.
    if (plan.year !== 2026 || !ownerUser) return;
    const ownerLink = `/sheets/${sheet.id}`;
    const approvalLink = `/approvals/${sheet.id}`;
    notificationValues.push({
      userId: ownerUser,
      title: "Lembar KPI 2026 siap diisi",
      body: "Silakan isi realisasi dan bukti dukung, lalu submit ke atasan.",
      link: ownerLink,
      readAt: submittedAt,
      createdAt: blastAt,
    });
    const queueApprover = plan.status === "APPROVAL_1" ? plan.route.approver1Id : plan.status === "APPROVAL_2" ? plan.route.approver2Id : null;
    const queueUser = userOf(queueApprover);
    if (queueUser) {
      notificationValues.push({
        userId: queueUser,
        title: "Lembar KPI menunggu persetujuan",
        body: `Lembar KPI ${ownerName} menunggu persetujuan Anda.`,
        link: approvalLink,
        createdAt: plan.status === "APPROVAL_2" && approved1At ? approved1At : (submittedAt ?? blastAt),
      });
    }
    if (plan.status === "REJECTED") {
      notificationValues.push({
        userId: ownerUser,
        title: "Lembar KPI dikembalikan",
        body: reason,
        link: ownerLink,
        createdAt: approved1At ?? blastAt,
      });
    }
    if (plan.status === "DONE") {
      notificationValues.push({
        userId: ownerUser,
        title: "Lembar KPI 2026 disetujui final",
        body: "Selamat, penilaian KPI Anda sudah selesai.",
        link: ownerLink,
        createdAt: approved1At ?? blastAt,
      });
    }
  });

  await db.insert(kpiSheetItems).values(itemValues);
  await db.insert(approvalHistory).values(historyValues);
  if (notificationValues.length) await db.insert(notifications).values(notificationValues);
}
