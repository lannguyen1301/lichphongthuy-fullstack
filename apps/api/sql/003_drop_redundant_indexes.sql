-- ============================================================================
-- 0003_drop_redundant_indexes — Chặng 5.3: xóa index thừa SAU KHI benchmark xác nhận
-- (docs/benchmark-5.3.md, mục "Index ứng viên": cả 5 đều "AN TOÀN ĐỂ XÓA" — không truy vấn nào hồi quy).
-- Chạy lặp lại được (IF EXISTS), không đụng dữ liệu.
-- ============================================================================

-- Bị phủ hoàn toàn bởi tiền tố cột của index composite mới
DROP INDEX IF EXISTS "idx_ai_sessions_user_created";            -- (user_id, created_at)  ⊂ idx_ai_sessions_user_updated (user_id, ...)
DROP INDEX IF EXISTS "idx_email_verifications_user_id";         -- (user_id)              ⊂ idx_email_verifications_user_purpose_created
DROP INDEX IF EXISTS "idx_family_members_user_id";              -- (user_id)              ⊂ idx_family_members_user_created

-- Partial index trên cột ghi nóng (used_at / is_revoked): benchmark không cho lợi ích đọc,
-- nhưng mỗi lần dùng/thu hồi token đều biến UPDATE thành non-HOT và ghi thêm index.
DROP INDEX IF EXISTS "idx_email_verifications_pending_partial";
DROP INDEX IF EXISTS "idx_refresh_tokens_active_user";
