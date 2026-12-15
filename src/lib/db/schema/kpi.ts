import { check, date, index, integer, jsonb, numeric, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { user } from "./auth";
import { historyAction, itemSource, perspective, periodStatus, polarity, sheetStatus } from "./enums";
import { employees, kpiMaster, positions } from "./master";

const createdAt = timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const periods = pgTable(
  "periods",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    year: integer("year").notNull().unique(),
    name: text("name").notNull(),
    openDate: date("open_date").notNull(),
    closeDate: date("close_date").notNull(),
    status: periodStatus("status").notNull().default("DRAFT"),
  },
  (t) => [check("periods_dates_ck", sql`${t.closeDate} >= ${t.openDate}`)],
);

export const approvalRoutes = pgTable(
  "approval_routes",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    periodId: integer("period_id")
      .notNull()
      .references(() => periods.id, { onDelete: "cascade" }),
    employeeId: integer("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    approver1Id: integer("approver1_id").references(() => employees.id, { onDelete: "set null" }),
    approver2Id: integer("approver2_id").references(() => employees.id, { onDelete: "set null" }),
  },
  (t) => [unique("approval_routes_period_employee_uq").on(t.periodId, t.employeeId)],
);

export const delegations = pgTable(
  "delegations",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    approverId: integer("approver_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    delegateId: integer("delegate_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
  },
  (t) => [
    check("delegations_dates_ck", sql`${t.endDate} >= ${t.startDate}`),
    check("delegations_self_ck", sql`${t.approverId} <> ${t.delegateId}`),
  ],
);

export const kpiSheets = pgTable(
  "kpi_sheets",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    periodId: integer("period_id")
      .notNull()
      .references(() => periods.id, { onDelete: "cascade" }),
    employeeId: integer("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    positionId: integer("position_id")
      .notNull()
      .references(() => positions.id, { onDelete: "restrict" }),
    approver1Id: integer("approver1_id").references(() => employees.id, { onDelete: "set null" }),
    approver2Id: integer("approver2_id").references(() => employees.id, { onDelete: "set null" }),
    status: sheetStatus("status").notNull().default("PREVIEW"),
    score: numeric("score", { precision: 6, scale: 2, mode: "number" }),
    gradeLabel: text("grade_label"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    createdAt,
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    unique("kpi_sheets_period_employee_uq").on(t.periodId, t.employeeId),
    index("kpi_sheets_status_idx").on(t.periodId, t.status),
    index("kpi_sheets_approver1_idx").on(t.approver1Id),
    index("kpi_sheets_approver2_idx").on(t.approver2Id),
  ],
);

export const kpiSheetItems = pgTable(
  "kpi_sheet_items",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    sheetId: integer("sheet_id")
      .notNull()
      .references(() => kpiSheets.id, { onDelete: "cascade" }),
    kpiId: integer("kpi_id").references(() => kpiMaster.id, { onDelete: "set null" }),
    source: itemSource("source").notNull(),
    name: text("name").notNull(),
    perspective: perspective("perspective").notNull(),
    unit: text("unit").notNull(),
    polarity: polarity("polarity").notNull(),
    weight: numeric("weight", { precision: 5, scale: 2, mode: "number" }).notNull(),
    target: numeric("target", { mode: "number" }).notNull(),
    actual: numeric("actual", { mode: "number" }),
    achievement: numeric("achievement", { precision: 6, scale: 2, mode: "number" }),
    score: numeric("score", { precision: 6, scale: 2, mode: "number" }),
    evidenceUrl: text("evidence_url"),
    reviewerNote: text("reviewer_note"),
  },
  (t) => [index("kpi_sheet_items_sheet_idx").on(t.sheetId)],
);

export const sheetSnapshots = pgTable(
  "sheet_snapshots",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    sheetId: integer("sheet_id")
      .notNull()
      .references(() => kpiSheets.id, { onDelete: "cascade" }),
    data: jsonb("data").notNull(),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt,
  },
  (t) => [index("sheet_snapshots_sheet_idx").on(t.sheetId)],
);

export const approvalHistory = pgTable(
  "approval_history",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    sheetId: integer("sheet_id")
      .notNull()
      .references(() => kpiSheets.id, { onDelete: "cascade" }),
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    action: historyAction("action").notNull(),
    fromStatus: sheetStatus("from_status"),
    toStatus: sheetStatus("to_status").notNull(),
    note: text("note"),
    createdAt,
  },
  (t) => [index("approval_history_sheet_idx").on(t.sheetId)],
);
