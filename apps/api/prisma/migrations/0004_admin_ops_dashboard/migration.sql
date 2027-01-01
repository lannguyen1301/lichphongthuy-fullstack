-- ============================================================================
-- Migration 0004_admin_ops_dashboard (PostgreSQL 18)
-- Bổ sung trạng thái tài khoản (ACTIVE / SUSPENDED), bảng cấu hình vận hành động
-- system_settings (singleton key='global') và bảng nhật ký quản trị admin_audit_logs.
-- Bảo toàn 100% dữ liệu người dùng, CHECK constraints, triggers & partial indexes hiện có.
-- ============================================================================

-- CreateEnum
CREATE TYPE "user_status" AS ENUM ('ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "announcement_tone" AS ENUM ('info', 'warning', 'danger');

-- AlterTable: users (mọi tài khoản cũ mặc định nhận status = 'ACTIVE')
ALTER TABLE "users"
    ADD COLUMN "status" "user_status" NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN "suspended_at" TIMESTAMPTZ(6),
    ADD COLUMN "suspended_reason" VARCHAR(500);

-- CreateTable: system_settings (singleton cấu hình vận hành toàn site)
CREATE TABLE "system_settings" (
    "key" VARCHAR(40) NOT NULL DEFAULT 'global',
    "ai_enabled" BOOLEAN NOT NULL DEFAULT true,
    "announcement_enabled" BOOLEAN NOT NULL DEFAULT false,
    "announcement_text" VARCHAR(500) NOT NULL DEFAULT '',
    "announcement_tone" "announcement_tone" NOT NULL DEFAULT 'info',
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by_id" UUID,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable: admin_audit_logs (nhật ký mọi thao tác quản trị)
CREATE TABLE "admin_audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "admin_id" UUID,
    "action" VARCHAR(80) NOT NULL,
    "target_type" VARCHAR(60) NOT NULL,
    "target_id" VARCHAR(120),
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "ip" VARCHAR(64),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_users_status_created" ON "users"("status", "created_at" DESC);
CREATE INDEX "idx_users_role_status" ON "users"("role", "status");
CREATE INDEX "idx_admin_audit_logs_created" ON "admin_audit_logs"("created_at" DESC, "id" DESC);
CREATE INDEX "idx_admin_audit_logs_action_created" ON "admin_audit_logs"("action", "created_at" DESC);
CREATE INDEX "idx_admin_audit_logs_admin_created" ON "admin_audit_logs"("admin_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "system_settings"
    ADD CONSTRAINT "system_settings_updated_by_id_fkey"
    FOREIGN KEY ("updated_by_id") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "admin_audit_logs"
    ADD CONSTRAINT "admin_audit_logs_admin_id_fkey"
    FOREIGN KEY ("admin_id") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE NO ACTION;

-- Khởi tạo sẵn bản ghi singleton cấu hình vận hành mặc định (Idempotent)
INSERT INTO "system_settings" ("key", "ai_enabled", "announcement_enabled", "announcement_text", "announcement_tone")
VALUES ('global', true, false, '', 'info')
ON CONFLICT ("key") DO NOTHING;
