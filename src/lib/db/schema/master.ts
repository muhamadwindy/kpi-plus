import {
  type AnyPgColumn,
  boolean,
  date,
  integer,
  numeric,
  pgTable,
  text,
  unique,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { orgLevel, perspective, polarity, positionGrade } from "./enums";

export const orgUnits = pgTable("org_units", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  level: orgLevel("level").notNull(),
  parentId: integer("parent_id").references((): AnyPgColumn => orgUnits.id, { onDelete: "restrict" }),
});

export const positions = pgTable("positions", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  orgUnitId: integer("org_unit_id")
    .notNull()
    .references(() => orgUnits.id, { onDelete: "restrict" }),
  grade: positionGrade("grade").notNull(),
});

export const employees = pgTable("employees", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  nip: text("nip").notNull().unique(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  // Null untuk akun non-penilaian, misalnya Administrator.
  positionId: integer("position_id").references(() => positions.id, { onDelete: "restrict" }),
  userId: text("user_id")
    .unique()
    .references(() => user.id, { onDelete: "set null" }),
  isActive: boolean("is_active").notNull().default(true),
  joinDate: date("join_date").notNull(),
});

export const kpiMaster = pgTable("kpi_master", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  perspective: perspective("perspective").notNull(),
  unit: text("unit").notNull(),
  polarity: polarity("polarity").notNull(),
  defaultTarget: numeric("default_target", { mode: "number" }),
  description: text("description"),
});

export const positionKpi = pgTable(
  "position_kpi",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    positionId: integer("position_id")
      .notNull()
      .references(() => positions.id, { onDelete: "cascade" }),
    kpiId: integer("kpi_id")
      .notNull()
      .references(() => kpiMaster.id, { onDelete: "restrict" }),
    weight: numeric("weight", { precision: 5, scale: 2, mode: "number" }).notNull(),
    target: numeric("target", { mode: "number" }).notNull(),
  },
  (t) => [unique("position_kpi_position_kpi_uq").on(t.positionId, t.kpiId)],
);
