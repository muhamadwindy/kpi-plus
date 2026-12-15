-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "org_level" AS ENUM ('DIREKTORAT', 'DIVISI', 'BAGIAN');

-- CreateEnum
CREATE TYPE "position_grade" AS ENUM ('STAF', 'KABAG', 'KADIV', 'DIREKTUR');

-- CreateEnum
CREATE TYPE "perspective" AS ENUM ('FINANSIAL', 'NASABAH', 'PROSES', 'PEMBELAJARAN');

-- CreateEnum
CREATE TYPE "polarity" AS ENUM ('HIGHER_BETTER', 'LOWER_BETTER');

-- CreateEnum
CREATE TYPE "period_status" AS ENUM ('DRAFT', 'OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "sheet_status" AS ENUM ('DRAFT', 'PREVIEW', 'SELF_ASSESSMENT', 'APPROVAL_1', 'APPROVAL_2', 'REJECTED', 'DONE');

-- CreateEnum
CREATE TYPE "item_source" AS ENUM ('MASTER', 'CUSTOM');

-- CreateEnum
CREATE TYPE "history_action" AS ENUM ('GENERATE', 'BLAST', 'SUBMIT', 'APPROVE', 'REJECT', 'ROLLBACK', 'CHANGE_APPROVER', 'RESET', 'UNDO_RESET');

-- CreateTable
CREATE TABLE "user" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "email_verified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "role" TEXT NOT NULL DEFAULT 'user',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "provider_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "access_token" TEXT,
    "refresh_token" TEXT,
    "id_token" TEXT,
    "access_token_expires_at" TIMESTAMPTZ,
    "refresh_token_expires_at" TIMESTAMPTZ,
    "scope" TEXT,
    "password" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_units" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "level" "org_level" NOT NULL,
    "parent_id" INTEGER,

    CONSTRAINT "org_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "positions" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "org_unit_id" INTEGER NOT NULL,
    "grade" "position_grade" NOT NULL,

    CONSTRAINT "positions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employees" (
    "id" SERIAL NOT NULL,
    "nip" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "position_id" INTEGER,
    "user_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "join_date" DATE NOT NULL,

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kpi_master" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "perspective" "perspective" NOT NULL,
    "unit" TEXT NOT NULL,
    "polarity" "polarity" NOT NULL,
    "default_target" DECIMAL,
    "description" TEXT,

    CONSTRAINT "kpi_master_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "position_kpi" (
    "id" SERIAL NOT NULL,
    "position_id" INTEGER NOT NULL,
    "kpi_id" INTEGER NOT NULL,
    "weight" DECIMAL(5,2) NOT NULL,
    "target" DECIMAL NOT NULL,

    CONSTRAINT "position_kpi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "periods" (
    "id" SERIAL NOT NULL,
    "year" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "open_date" DATE NOT NULL,
    "close_date" DATE NOT NULL,
    "status" "period_status" NOT NULL DEFAULT 'DRAFT',

    CONSTRAINT "periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_routes" (
    "id" SERIAL NOT NULL,
    "period_id" INTEGER NOT NULL,
    "employee_id" INTEGER NOT NULL,
    "approver1_id" INTEGER,
    "approver2_id" INTEGER,

    CONSTRAINT "approval_routes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delegations" (
    "id" SERIAL NOT NULL,
    "approver_id" INTEGER NOT NULL,
    "delegate_id" INTEGER NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,

    CONSTRAINT "delegations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kpi_sheets" (
    "id" SERIAL NOT NULL,
    "period_id" INTEGER NOT NULL,
    "employee_id" INTEGER NOT NULL,
    "position_id" INTEGER NOT NULL,
    "approver1_id" INTEGER,
    "approver2_id" INTEGER,
    "status" "sheet_status" NOT NULL DEFAULT 'PREVIEW',
    "score" DECIMAL(6,2),
    "grade_label" TEXT,
    "submitted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kpi_sheets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kpi_sheet_items" (
    "id" SERIAL NOT NULL,
    "sheet_id" INTEGER NOT NULL,
    "kpi_id" INTEGER,
    "source" "item_source" NOT NULL,
    "name" TEXT NOT NULL,
    "perspective" "perspective" NOT NULL,
    "unit" TEXT NOT NULL,
    "polarity" "polarity" NOT NULL,
    "weight" DECIMAL(5,2) NOT NULL,
    "target" DECIMAL NOT NULL,
    "actual" DECIMAL,
    "achievement" DECIMAL(6,2),
    "score" DECIMAL(6,2),
    "evidence_url" TEXT,
    "reviewer_note" TEXT,

    CONSTRAINT "kpi_sheet_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sheet_snapshots" (
    "id" SERIAL NOT NULL,
    "sheet_id" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "created_by" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sheet_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_history" (
    "id" SERIAL NOT NULL,
    "sheet_id" INTEGER NOT NULL,
    "actor_id" TEXT,
    "action" "history_action" NOT NULL,
    "from_status" "sheet_status",
    "to_status" "sheet_status" NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "approval_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" SERIAL NOT NULL,
    "user_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "link" TEXT,
    "read_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" SERIAL NOT NULL,
    "actor_id" TEXT,
    "entity" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_profile" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "tagline" TEXT,
    "description" TEXT,
    "logo_url" TEXT,
    "primary_color" TEXT NOT NULL,
    "accent_color" TEXT NOT NULL,
    "address" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "owner_name" TEXT,
    "owner_photo_url" TEXT,
    "owner_bio" TEXT,
    "github_url" TEXT,
    "linkedin_url" TEXT,
    "portfolio_url" TEXT,

    CONSTRAINT "company_profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_prefs" (
    "user_id" TEXT NOT NULL,
    "tour_completed" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "user_prefs_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");

-- CreateIndex
CREATE INDEX "session_user_id_idx" ON "session"("user_id");

-- CreateIndex
CREATE INDEX "account_user_id_idx" ON "account"("user_id");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "org_units_code_key" ON "org_units"("code");

-- CreateIndex
CREATE UNIQUE INDEX "positions_code_key" ON "positions"("code");

-- CreateIndex
CREATE UNIQUE INDEX "employees_nip_key" ON "employees"("nip");

-- CreateIndex
CREATE UNIQUE INDEX "employees_email_key" ON "employees"("email");

-- CreateIndex
CREATE UNIQUE INDEX "employees_user_id_key" ON "employees"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "kpi_master_code_key" ON "kpi_master"("code");

-- CreateIndex
CREATE UNIQUE INDEX "position_kpi_position_kpi_uq" ON "position_kpi"("position_id", "kpi_id");

-- CreateIndex
CREATE UNIQUE INDEX "periods_year_key" ON "periods"("year");

-- CreateIndex
CREATE UNIQUE INDEX "approval_routes_period_employee_uq" ON "approval_routes"("period_id", "employee_id");

-- CreateIndex
CREATE INDEX "kpi_sheets_status_idx" ON "kpi_sheets"("period_id", "status");

-- CreateIndex
CREATE INDEX "kpi_sheets_approver1_idx" ON "kpi_sheets"("approver1_id");

-- CreateIndex
CREATE INDEX "kpi_sheets_approver2_idx" ON "kpi_sheets"("approver2_id");

-- CreateIndex
CREATE UNIQUE INDEX "kpi_sheets_period_employee_uq" ON "kpi_sheets"("period_id", "employee_id");

-- CreateIndex
CREATE INDEX "kpi_sheet_items_sheet_idx" ON "kpi_sheet_items"("sheet_id");

-- CreateIndex
CREATE INDEX "sheet_snapshots_sheet_idx" ON "sheet_snapshots"("sheet_id");

-- CreateIndex
CREATE INDEX "approval_history_sheet_idx" ON "approval_history"("sheet_id");

-- CreateIndex
CREATE INDEX "notifications_user_idx" ON "notifications"("user_id", "read_at");

-- CreateIndex
CREATE INDEX "audit_logs_entity_idx" ON "audit_logs"("entity", "entity_id");

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_units" ADD CONSTRAINT "org_units_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "positions" ADD CONSTRAINT "positions_org_unit_id_fkey" FOREIGN KEY ("org_unit_id") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "positions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "position_kpi" ADD CONSTRAINT "position_kpi_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "positions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "position_kpi" ADD CONSTRAINT "position_kpi_kpi_id_fkey" FOREIGN KEY ("kpi_id") REFERENCES "kpi_master"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_routes" ADD CONSTRAINT "approval_routes_period_id_fkey" FOREIGN KEY ("period_id") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_routes" ADD CONSTRAINT "approval_routes_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_routes" ADD CONSTRAINT "approval_routes_approver1_id_fkey" FOREIGN KEY ("approver1_id") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_routes" ADD CONSTRAINT "approval_routes_approver2_id_fkey" FOREIGN KEY ("approver2_id") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delegations" ADD CONSTRAINT "delegations_approver_id_fkey" FOREIGN KEY ("approver_id") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delegations" ADD CONSTRAINT "delegations_delegate_id_fkey" FOREIGN KEY ("delegate_id") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi_sheets" ADD CONSTRAINT "kpi_sheets_period_id_fkey" FOREIGN KEY ("period_id") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi_sheets" ADD CONSTRAINT "kpi_sheets_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi_sheets" ADD CONSTRAINT "kpi_sheets_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "positions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi_sheets" ADD CONSTRAINT "kpi_sheets_approver1_id_fkey" FOREIGN KEY ("approver1_id") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi_sheets" ADD CONSTRAINT "kpi_sheets_approver2_id_fkey" FOREIGN KEY ("approver2_id") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi_sheet_items" ADD CONSTRAINT "kpi_sheet_items_sheet_id_fkey" FOREIGN KEY ("sheet_id") REFERENCES "kpi_sheets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kpi_sheet_items" ADD CONSTRAINT "kpi_sheet_items_kpi_id_fkey" FOREIGN KEY ("kpi_id") REFERENCES "kpi_master"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sheet_snapshots" ADD CONSTRAINT "sheet_snapshots_sheet_id_fkey" FOREIGN KEY ("sheet_id") REFERENCES "kpi_sheets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sheet_snapshots" ADD CONSTRAINT "sheet_snapshots_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_history" ADD CONSTRAINT "approval_history_sheet_id_fkey" FOREIGN KEY ("sheet_id") REFERENCES "kpi_sheets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_history" ADD CONSTRAINT "approval_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_prefs" ADD CONSTRAINT "user_prefs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Check constraint: tidak bisa ditulis di schema.prisma, jadi ditambahkan manual.
ALTER TABLE "periods" ADD CONSTRAINT "periods_dates_ck" CHECK ("close_date" >= "open_date");
ALTER TABLE "delegations" ADD CONSTRAINT "delegations_dates_ck" CHECK ("end_date" >= "start_date");
ALTER TABLE "delegations" ADD CONSTRAINT "delegations_self_ck" CHECK ("approver_id" <> "delegate_id");
