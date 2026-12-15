import { pgEnum } from "drizzle-orm/pg-core";

export const orgLevel = pgEnum("org_level", ["DIREKTORAT", "DIVISI", "BAGIAN"]);
export const positionGrade = pgEnum("position_grade", ["STAF", "KABAG", "KADIV", "DIREKTUR"]);
export const perspective = pgEnum("perspective", ["FINANSIAL", "NASABAH", "PROSES", "PEMBELAJARAN"]);
export const polarity = pgEnum("polarity", ["HIGHER_BETTER", "LOWER_BETTER"]);
export const periodStatus = pgEnum("period_status", ["DRAFT", "OPEN", "CLOSED"]);
export const sheetStatus = pgEnum("sheet_status", [
  "DRAFT",
  "PREVIEW",
  "SELF_ASSESSMENT",
  "APPROVAL_1",
  "APPROVAL_2",
  "REJECTED",
  "DONE",
]);
export const itemSource = pgEnum("item_source", ["MASTER", "CUSTOM"]);
export const historyAction = pgEnum("history_action", [
  "GENERATE",
  "BLAST",
  "SUBMIT",
  "APPROVE",
  "REJECT",
  "ROLLBACK",
  "CHANGE_APPROVER",
  "RESET",
  "UNDO_RESET",
]);

export type SheetStatus = (typeof sheetStatus.enumValues)[number];
export type Polarity = (typeof polarity.enumValues)[number];
export type Perspective = (typeof perspective.enumValues)[number];
