-- ============================================================================
-- 0002_perf_indexes — Chặng 5.3: Composite / Partial Index khớp WHERE + ORDER BY thực tế
-- An toàn & chạy lặp lại được: chỉ CREATE INDEX IF NOT EXISTS, không đụng dữ liệu.
-- Không dùng CONCURRENTLY vì Prisma bọc migration trong transaction; với bảng lớn trên production
-- hãy chạy thủ công bản CONCURRENTLY (xem apps/api/sql/002_perf_indexes.sql) rồi `migrate resolve`.
-- ============================================================================

-- saved_readings: sort `pinnedFirst` (is_pinned DESC, created_at DESC, id ASC) & `createdAt_desc`
CREATE INDEX IF NOT EXISTS "idx_saved_readings_user_pinned_created"
  ON "saved_readings" ("user_id", "is_pinned" DESC, "created_at" DESC, "id");
CREATE INDEX IF NOT EXISTS "idx_saved_readings_user_created"
  ON "saved_readings" ("user_id", "created_at" DESC, "id");
-- Đếm / lọc bản ghi đã ghim (giới hạn tối đa vài chục / user)
CREATE INDEX IF NOT EXISTS "idx_saved_readings_user_pinned_partial"
  ON "saved_readings" ("user_id") WHERE "is_pinned";

-- ai_sessions: ORDER BY updated_at DESC, id DESC (có / không lọc feature)
CREATE INDEX IF NOT EXISTS "idx_ai_sessions_user_updated"
  ON "ai_sessions" ("user_id", "updated_at" DESC, "id" DESC);
CREATE INDEX IF NOT EXISTS "idx_ai_sessions_user_feature_updated"
  ON "ai_sessions" ("user_id", "feature", "updated_at" DESC, "id" DESC);

-- email_verifications: findLatest / invalidatePending / cron dọn token hết hạn
CREATE INDEX IF NOT EXISTS "idx_email_verifications_user_purpose_created"
  ON "email_verifications" ("user_id", "purpose", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "idx_email_verifications_pending_partial"
  ON "email_verifications" ("user_id", "purpose") WHERE "used_at" IS NULL;
CREATE INDEX IF NOT EXISTS "idx_email_verifications_expires_at"
  ON "email_verifications" ("expires_at");

-- refresh_tokens: revokeAllActiveByUserId chỉ chạm các token còn hiệu lực
CREATE INDEX IF NOT EXISTS "idx_refresh_tokens_active_user"
  ON "refresh_tokens" ("user_id") WHERE "is_revoked" = false;

-- users: findVerifiedUsersBatch (keyset theo id) của job nhắc lịch
CREATE INDEX IF NOT EXISTS "idx_users_verified_id"
  ON "users" ("id") WHERE "is_verified" = true;

-- family_members: ORDER BY created_at DESC, id ASC
CREATE INDEX IF NOT EXISTS "idx_family_members_user_created"
  ON "family_members" ("user_id", "created_at" DESC, "id");
