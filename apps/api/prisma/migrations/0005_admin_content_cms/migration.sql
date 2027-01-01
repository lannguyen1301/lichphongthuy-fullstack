-- ============================================================================
-- Migration 0005_admin_content_cms (PostgreSQL 18)
-- Bổ sung 3 bảng Content CMS trong Admin Dashboard:
--   - cms_prayers  (Văn khấn cổ truyền)
--   - cms_figures  (Danh nhân lịch sử & văn hóa)
--   - cms_holidays (Ngày lễ & Sự kiện Dương lịch / Âm lịch)
-- Bảo toàn 100% dữ liệu, CHECK constraints, triggers & partial indexes hiện có.
-- ============================================================================

-- CreateEnum
CREATE TYPE "cms_status" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "cms_calendar_type" AS ENUM ('SOLAR', 'LUNAR');

-- CreateEnum
CREATE TYPE "cms_holiday_category" AS ENUM ('NATIONAL', 'TRADITIONAL', 'RELIGIOUS', 'SEASONAL');

-- CreateTable: cms_prayers
CREATE TABLE "cms_prayers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" VARCHAR(160) NOT NULL,
    "title" VARCHAR(250) NOT NULL,
    "category" VARCHAR(80) NOT NULL,
    "occasion" VARCHAR(250),
    "summary" TEXT,
    "content" TEXT NOT NULL,
    "offerings" JSONB NOT NULL DEFAULT '[]',
    "status" "cms_status" NOT NULL DEFAULT 'PUBLISHED',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "updated_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cms_prayers_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cms_prayers_slug_key" UNIQUE ("slug")
);

-- CreateTable: cms_figures
CREATE TABLE "cms_figures" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" VARCHAR(160) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "other_names" JSONB NOT NULL DEFAULT '[]',
    "birth_date" VARCHAR(40),
    "birth_year" INTEGER,
    "death_date" VARCHAR(40),
    "death_year" INTEGER,
    "birth_month" INTEGER,
    "hometown" VARCHAR(200),
    "field" VARCHAR(200),
    "category_id" VARCHAR(80),
    "summary" TEXT,
    "biography" JSONB NOT NULL DEFAULT '[]',
    "quote" TEXT,
    "cover_image" VARCHAR(500),
    "source_note" VARCHAR(500),
    "status" "cms_status" NOT NULL DEFAULT 'PUBLISHED',
    "updated_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cms_figures_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cms_figures_slug_key" UNIQUE ("slug"),
    CONSTRAINT "chk_cms_figures_birth_month" CHECK ("birth_month" IS NULL OR ("birth_month" >= 1 AND "birth_month" <= 12))
);

-- CreateTable: cms_holidays
CREATE TABLE "cms_holidays" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" VARCHAR(160) NOT NULL,
    "title" VARCHAR(250) NOT NULL,
    "calendar_type" "cms_calendar_type" NOT NULL DEFAULT 'SOLAR',
    "day" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "category" "cms_holiday_category" NOT NULL DEFAULT 'TRADITIONAL',
    "is_public_holiday" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "ritual_guide" TEXT,
    "status" "cms_status" NOT NULL DEFAULT 'PUBLISHED',
    "updated_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cms_holidays_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cms_holidays_slug_key" UNIQUE ("slug"),
    CONSTRAINT "chk_cms_holidays_day" CHECK ("day" >= 1 AND "day" <= 31),
    CONSTRAINT "chk_cms_holidays_month" CHECK ("month" >= 1 AND "month" <= 12)
);

-- CreateIndex
CREATE INDEX "idx_cms_prayers_status_sort" ON "cms_prayers"("status", "sort_order", "updated_at" DESC);
CREATE INDEX "idx_cms_prayers_category_status" ON "cms_prayers"("category", "status");

CREATE INDEX "idx_cms_figures_status_updated" ON "cms_figures"("status", "updated_at" DESC);
CREATE INDEX "idx_cms_figures_birth_month_status" ON "cms_figures"("birth_month", "status");
CREATE INDEX "idx_cms_figures_category_status" ON "cms_figures"("category_id", "status");

CREATE INDEX "idx_cms_holidays_status_date" ON "cms_holidays"("status", "calendar_type", "month", "day");
CREATE INDEX "idx_cms_holidays_category_status" ON "cms_holidays"("category", "status");

-- AddForeignKey
ALTER TABLE "cms_prayers"
    ADD CONSTRAINT "cms_prayers_updated_by_id_fkey"
    FOREIGN KEY ("updated_by_id") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "cms_figures"
    ADD CONSTRAINT "cms_figures_updated_by_id_fkey"
    FOREIGN KEY ("updated_by_id") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "cms_holidays"
    ADD CONSTRAINT "cms_holidays_updated_by_id_fkey"
    FOREIGN KEY ("updated_by_id") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE NO ACTION;
