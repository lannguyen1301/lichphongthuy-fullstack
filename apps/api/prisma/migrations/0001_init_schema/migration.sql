-- ============================================================================
-- Baseline Migration 0001_init_schema (PostgreSQL 18)
-- Đồng bộ 100% giữa prisma/schema.prisma và sql/001_init_schema.sql
-- Bảo toàn cả CHECK constraint (chk_users_email_lower) và PL/pgSQL Triggers
-- ============================================================================

-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('user', 'admin');

-- CreateEnum
CREATE TYPE "gender_type" AS ENUM ('male', 'female');

-- CreateEnum
CREATE TYPE "element_type" AS ENUM ('wood', 'fire', 'earth', 'metal', 'water');

-- CreateEnum
CREATE TYPE "feature_type" AS ENUM ('sim', 'kymon', 'phitinh', 'bazi', 'tuvi', 'iching');

-- CreateEnum
CREATE TYPE "ai_role" AS ENUM ('system', 'user', 'assistant', 'tool');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "avatar_url" TEXT,
    "role" "user_role" NOT NULL DEFAULT 'user',
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "theme_element" "element_type" NOT NULL DEFAULT 'earth',
    "birth_date" DATE,
    "birth_hour_known" BOOLEAN NOT NULL DEFAULT false,
    "birth_hour_key" VARCHAR(20),
    "gender" "gender_type",
    "vegan_schedule" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "chk_users_email_lower" CHECK ("email" = lower("email"))
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "replaced_by_token_hash" VARCHAR(255),
    "user_agent" TEXT,
    "ip_address" VARCHAR(64),
    "is_revoked" BOOLEAN NOT NULL DEFAULT false,
    "revoked_at" TIMESTAMPTZ(6),
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_verifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "purpose" VARCHAR(40) NOT NULL DEFAULT 'verify_email',
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_members" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "relation" VARCHAR(60) NOT NULL,
    "birth_date" DATE NOT NULL,
    "birth_hour_known" BOOLEAN NOT NULL DEFAULT false,
    "birth_hour_key" VARCHAR(20),
    "gender" "gender_type" NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "family_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_readings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "feature" "feature_type" NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "input_payload" JSONB NOT NULL,
    "result_snapshot" JSONB NOT NULL,
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_readings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID,
    "feature" "feature_type" NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "context_snapshot" JSONB NOT NULL,
    "provider" VARCHAR(40) NOT NULL,
    "model_name" VARCHAR(80) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "session_id" UUID NOT NULL,
    "role" "ai_role" NOT NULL,
    "content" TEXT NOT NULL,
    "prompt_tokens" INTEGER DEFAULT 0,
    "completion_tokens" INTEGER DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_response_cache" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "feature" "feature_type" NOT NULL,
    "input_hash" VARCHAR(64) NOT NULL,
    "response_text" TEXT NOT NULL,
    "model_name" VARCHAR(80) NOT NULL,
    "hit_count" INTEGER NOT NULL DEFAULT 1,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_response_cache_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "idx_refresh_tokens_user_id" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE INDEX "idx_refresh_tokens_expires_at" ON "refresh_tokens"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "email_verifications_token_hash_key" ON "email_verifications"("token_hash");

-- CreateIndex
CREATE INDEX "idx_email_verifications_user_id" ON "email_verifications"("user_id");

-- CreateIndex
CREATE INDEX "idx_family_members_user_id" ON "family_members"("user_id");

-- CreateIndex
CREATE INDEX "idx_saved_readings_user_feature_created" ON "saved_readings"("user_id", "feature", "created_at");

-- CreateIndex
CREATE INDEX "idx_ai_sessions_user_created" ON "ai_sessions"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_ai_messages_session_created" ON "ai_messages"("session_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "ai_response_cache_input_hash_key" ON "ai_response_cache"("input_hash");

-- CreateIndex
CREATE INDEX "idx_ai_response_cache_expires_at" ON "ai_response_cache"("expires_at");

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "email_verifications" ADD CONSTRAINT "email_verifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "family_members" ADD CONSTRAINT "family_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "saved_readings" ADD CONSTRAINT "saved_readings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ai_sessions" ADD CONSTRAINT "ai_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "ai_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- Trigger Function & Triggers tự động cập nhật updated_at
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_updated_at ON "users";
CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON "users"
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_family_members_updated_at ON "family_members";
CREATE TRIGGER trg_family_members_updated_at
BEFORE UPDATE ON "family_members"
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_ai_sessions_updated_at ON "ai_sessions";
CREATE TRIGGER trg_ai_sessions_updated_at
BEFORE UPDATE ON "ai_sessions"
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();
