CREATE TYPE "public"."history_action" AS ENUM('GENERATE', 'BLAST', 'SUBMIT', 'APPROVE', 'REJECT', 'ROLLBACK', 'CHANGE_APPROVER', 'RESET', 'UNDO_RESET');--> statement-breakpoint
CREATE TYPE "public"."item_source" AS ENUM('MASTER', 'CUSTOM');--> statement-breakpoint
CREATE TYPE "public"."org_level" AS ENUM('DIREKTORAT', 'DIVISI', 'BAGIAN');--> statement-breakpoint
CREATE TYPE "public"."period_status" AS ENUM('DRAFT', 'OPEN', 'CLOSED');--> statement-breakpoint
CREATE TYPE "public"."perspective" AS ENUM('FINANSIAL', 'NASABAH', 'PROSES', 'PEMBELAJARAN');--> statement-breakpoint
CREATE TYPE "public"."polarity" AS ENUM('HIGHER_BETTER', 'LOWER_BETTER');--> statement-breakpoint
CREATE TYPE "public"."position_grade" AS ENUM('STAF', 'KABAG', 'KADIV', 'DIREKTUR');--> statement-breakpoint
CREATE TYPE "public"."sheet_status" AS ENUM('DRAFT', 'PREVIEW', 'SELF_ASSESSMENT', 'APPROVAL_1', 'APPROVAL_2', 'REJECTED', 'DONE');--> statement-breakpoint
CREATE TABLE "approval_history" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "approval_history_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"sheet_id" integer NOT NULL,
	"actor_id" text,
	"action" "history_action" NOT NULL,
	"from_status" "sheet_status",
	"to_status" "sheet_status" NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "approval_routes" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "approval_routes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"period_id" integer NOT NULL,
	"employee_id" integer NOT NULL,
	"approver1_id" integer,
	"approver2_id" integer,
	CONSTRAINT "approval_routes_period_employee_uq" UNIQUE("period_id","employee_id")
);
--> statement-breakpoint
CREATE TABLE "delegations" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "delegations_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"approver_id" integer NOT NULL,
	"delegate_id" integer NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	CONSTRAINT "delegations_dates_ck" CHECK ("delegations"."end_date" >= "delegations"."start_date"),
	CONSTRAINT "delegations_self_ck" CHECK ("delegations"."approver_id" <> "delegations"."delegate_id")
);
--> statement-breakpoint
CREATE TABLE "kpi_sheet_items" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "kpi_sheet_items_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"sheet_id" integer NOT NULL,
	"kpi_id" integer,
	"source" "item_source" NOT NULL,
	"name" text NOT NULL,
	"perspective" "perspective" NOT NULL,
	"unit" text NOT NULL,
	"polarity" "polarity" NOT NULL,
	"weight" numeric(5, 2) NOT NULL,
	"target" numeric NOT NULL,
	"actual" numeric,
	"achievement" numeric(6, 2),
	"score" numeric(6, 2),
	"evidence_url" text,
	"reviewer_note" text
);
--> statement-breakpoint
CREATE TABLE "kpi_sheets" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "kpi_sheets_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"period_id" integer NOT NULL,
	"employee_id" integer NOT NULL,
	"position_id" integer NOT NULL,
	"approver1_id" integer,
	"approver2_id" integer,
	"status" "sheet_status" DEFAULT 'PREVIEW' NOT NULL,
	"score" numeric(6, 2),
	"grade_label" text,
	"submitted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "kpi_sheets_period_employee_uq" UNIQUE("period_id","employee_id")
);
--> statement-breakpoint
CREATE TABLE "periods" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "periods_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"year" integer NOT NULL,
	"name" text NOT NULL,
	"open_date" date NOT NULL,
	"close_date" date NOT NULL,
	"status" "period_status" DEFAULT 'DRAFT' NOT NULL,
	CONSTRAINT "periods_year_unique" UNIQUE("year"),
	CONSTRAINT "periods_dates_ck" CHECK ("periods"."close_date" >= "periods"."open_date")
);
--> statement-breakpoint
CREATE TABLE "sheet_snapshots" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "sheet_snapshots_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"sheet_id" integer NOT NULL,
	"data" jsonb NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employees" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "employees_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nip" text NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"position_id" integer,
	"user_id" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"join_date" date NOT NULL,
	CONSTRAINT "employees_nip_unique" UNIQUE("nip"),
	CONSTRAINT "employees_email_unique" UNIQUE("email"),
	CONSTRAINT "employees_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "kpi_master" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "kpi_master_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"code" text NOT NULL,
	"name" text NOT NULL,
	"perspective" "perspective" NOT NULL,
	"unit" text NOT NULL,
	"polarity" "polarity" NOT NULL,
	"default_target" numeric,
	"description" text,
	CONSTRAINT "kpi_master_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "org_units" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "org_units_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"code" text NOT NULL,
	"name" text NOT NULL,
	"level" "org_level" NOT NULL,
	"parent_id" integer,
	CONSTRAINT "org_units_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "position_kpi" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "position_kpi_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"position_id" integer NOT NULL,
	"kpi_id" integer NOT NULL,
	"weight" numeric(5, 2) NOT NULL,
	"target" numeric NOT NULL,
	CONSTRAINT "position_kpi_position_kpi_uq" UNIQUE("position_id","kpi_id")
);
--> statement-breakpoint
CREATE TABLE "positions" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "positions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"code" text NOT NULL,
	"name" text NOT NULL,
	"org_unit_id" integer NOT NULL,
	"grade" "position_grade" NOT NULL,
	CONSTRAINT "positions_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "audit_logs_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"actor_id" text,
	"entity" text NOT NULL,
	"entity_id" text NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "company_profile" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "company_profile_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"tagline" text,
	"description" text,
	"logo_url" text,
	"primary_color" text NOT NULL,
	"accent_color" text NOT NULL,
	"address" text,
	"email" text,
	"phone" text,
	"owner_name" text,
	"owner_photo_url" text,
	"owner_bio" text,
	"github_url" text,
	"linkedin_url" text,
	"portfolio_url" text
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "notifications_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"body" text,
	"link" text,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_prefs" (
	"user_id" text PRIMARY KEY NOT NULL,
	"tour_completed" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "role" text DEFAULT 'user' NOT NULL;--> statement-breakpoint
ALTER TABLE "approval_history" ADD CONSTRAINT "approval_history_sheet_id_kpi_sheets_id_fk" FOREIGN KEY ("sheet_id") REFERENCES "public"."kpi_sheets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_history" ADD CONSTRAINT "approval_history_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_routes" ADD CONSTRAINT "approval_routes_period_id_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."periods"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_routes" ADD CONSTRAINT "approval_routes_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_routes" ADD CONSTRAINT "approval_routes_approver1_id_employees_id_fk" FOREIGN KEY ("approver1_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_routes" ADD CONSTRAINT "approval_routes_approver2_id_employees_id_fk" FOREIGN KEY ("approver2_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delegations" ADD CONSTRAINT "delegations_approver_id_employees_id_fk" FOREIGN KEY ("approver_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delegations" ADD CONSTRAINT "delegations_delegate_id_employees_id_fk" FOREIGN KEY ("delegate_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kpi_sheet_items" ADD CONSTRAINT "kpi_sheet_items_sheet_id_kpi_sheets_id_fk" FOREIGN KEY ("sheet_id") REFERENCES "public"."kpi_sheets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kpi_sheet_items" ADD CONSTRAINT "kpi_sheet_items_kpi_id_kpi_master_id_fk" FOREIGN KEY ("kpi_id") REFERENCES "public"."kpi_master"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kpi_sheets" ADD CONSTRAINT "kpi_sheets_period_id_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."periods"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kpi_sheets" ADD CONSTRAINT "kpi_sheets_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kpi_sheets" ADD CONSTRAINT "kpi_sheets_position_id_positions_id_fk" FOREIGN KEY ("position_id") REFERENCES "public"."positions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kpi_sheets" ADD CONSTRAINT "kpi_sheets_approver1_id_employees_id_fk" FOREIGN KEY ("approver1_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kpi_sheets" ADD CONSTRAINT "kpi_sheets_approver2_id_employees_id_fk" FOREIGN KEY ("approver2_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sheet_snapshots" ADD CONSTRAINT "sheet_snapshots_sheet_id_kpi_sheets_id_fk" FOREIGN KEY ("sheet_id") REFERENCES "public"."kpi_sheets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sheet_snapshots" ADD CONSTRAINT "sheet_snapshots_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employees" ADD CONSTRAINT "employees_position_id_positions_id_fk" FOREIGN KEY ("position_id") REFERENCES "public"."positions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employees" ADD CONSTRAINT "employees_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_units" ADD CONSTRAINT "org_units_parent_id_org_units_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."org_units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "position_kpi" ADD CONSTRAINT "position_kpi_position_id_positions_id_fk" FOREIGN KEY ("position_id") REFERENCES "public"."positions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "position_kpi" ADD CONSTRAINT "position_kpi_kpi_id_kpi_master_id_fk" FOREIGN KEY ("kpi_id") REFERENCES "public"."kpi_master"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "positions" ADD CONSTRAINT "positions_org_unit_id_org_units_id_fk" FOREIGN KEY ("org_unit_id") REFERENCES "public"."org_units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_prefs" ADD CONSTRAINT "user_prefs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "approval_history_sheet_idx" ON "approval_history" USING btree ("sheet_id");--> statement-breakpoint
CREATE INDEX "kpi_sheet_items_sheet_idx" ON "kpi_sheet_items" USING btree ("sheet_id");--> statement-breakpoint
CREATE INDEX "kpi_sheets_status_idx" ON "kpi_sheets" USING btree ("period_id","status");--> statement-breakpoint
CREATE INDEX "kpi_sheets_approver1_idx" ON "kpi_sheets" USING btree ("approver1_id");--> statement-breakpoint
CREATE INDEX "kpi_sheets_approver2_idx" ON "kpi_sheets" USING btree ("approver2_id");--> statement-breakpoint
CREATE INDEX "sheet_snapshots_sheet_idx" ON "sheet_snapshots" USING btree ("sheet_id");--> statement-breakpoint
CREATE INDEX "audit_logs_entity_idx" ON "audit_logs" USING btree ("entity","entity_id");--> statement-breakpoint
CREATE INDEX "notifications_user_idx" ON "notifications" USING btree ("user_id","read_at");