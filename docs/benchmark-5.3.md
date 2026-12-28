# Benchmark Chặng 5.3 — PostgreSQL: Composite/Partial Index & Cursor Pagination

> Sinh tự động bởi `apps/api/scripts/bench-explain.js` lúc 2026-12-28T02:03:08.514Z — **không sửa tay**.

## Môi trường & dữ liệu giả

- PostgreSQL: `18.4`
- Seed: 300 user · 50000 saved_readings · 25000 ai_sessions · 20000 email_verifications · 20000 refresh_tokens · 8000 family_members (seed 8.6s)
- User nặng (~40% dữ liệu): 20218 saved_readings, 10019 ai_sessions, 3115 family_members. Trang "sâu" = OFFSET ở 80% (saved 16174 · ai 8015 · family 2492).
- Mỗi truy vấn: 1 lần warm-up + 3 lần đo, lấy **trung vị** `Execution Time`. `Buffers` = shared hit + read.
- **TRƯỚC** = DROP toàn bộ index mới của 5.3 trong transaction rồi ROLLBACK (mô phỏng schema cũ). **SAU** = schema hiện tại.
- Cursor: khóa thời gian dạng chuỗi microsecond (`TIMESTAMPTZ(6)`), điều kiện `col <= x AND (col < x OR id ...)` để seek bằng Index Cond.

## saved_readings

| Truy vấn | TRƯỚC (ms) | SAU (ms) | Tăng tốc | Buffers trước → sau | Index dùng (SAU) | Cảnh báo |
|---|---:|---:|---:|---:|---|---|
| pinnedFirst · OFFSET trang 1 (savedReading.listByUser) | 9.00 | 0.04 | 243.2× | 2272 → 23 | `idx_saved_readings_user_pinned_created` | — |
| pinnedFirst · OFFSET sâu (16174) | 39.9 | 39.5 | 1.0× | 2272 → 2272 | — | Seq Scan(saved_readings), Sort |
| pinnedFirst · CURSOR cùng vị trí sâu (listKeysetByUser) | 5.74 | 0.07 | 78.7× | 365 → 26 | `idx_saved_readings_user_pinned_created` | — |
| pinnedFirst · CURSOR trong nhóm ghim (UNION ALL 2 nhóm) | 34.3 | 0.10 | 339.6× | 4544 → 51 | `idx_saved_readings_user_pinned_created` | — |
| createdAt_desc · OFFSET sâu (16174) | 15.1 | 14.4 | 1.0× | 2272 → 2272 | — | Seq Scan(saved_readings), Sort |
| createdAt_desc · CURSOR cùng vị trí sâu | 5.41 | 0.06 | 94.9× | 365 → 26 | `idx_saved_readings_user_created` | — |
| pinnedFirst + lọc feature · trang 1 | 1.32 | 0.08 | 16.1× | 336 → 136 | `idx_saved_readings_user_pinned_created` | — |
| COUNT bản ghi đã ghim (countPinnedByUser) | 5.29 | 0.18 | 29.9× | 2272 → 230 | `idx_saved_readings_user_pinned_partial` | — |

## ai_sessions

| Truy vấn | TRƯỚC (ms) | SAU (ms) | Tăng tốc | Buffers trước → sau | Index dùng (SAU) | Cảnh báo |
|---|---:|---:|---:|---:|---|---|
| updated_at DESC, id DESC · OFFSET sâu (8015) (aiSession.listByUser) | 7.04 | 6.57 | 1.1× | 1073 → 1073 | — | Seq Scan(ai_sessions), Sort |
| updated_at DESC, id DESC · CURSOR cùng vị trí sâu | 4.31 | 0.04 | 116.5× | 1073 → 4 | `idx_ai_sessions_user_updated` | — |
| lọc feature · trang 1 | 2.19 | 0.03 | 84.2× | 1073 → 18 | `idx_ai_sessions_user_feature_updated` | — |

## family_members

| Truy vấn | TRƯỚC (ms) | SAU (ms) | Tăng tốc | Buffers trước → sau | Index dùng (SAU) | Cảnh báo |
|---|---:|---:|---:|---:|---|---|
| created_at DESC, id ASC · OFFSET sâu (2492) (familyMember.listByUser) | 1.26 | 1.26 | 1.0× | 53 → 53 | `idx_family_members_user_id` | Sort |
| created_at DESC, id ASC · CURSOR cùng vị trí sâu | 0.96 | 0.05 | 18.9× | 53 → 25 | `idx_family_members_user_created` | — |

## email_verifications

| Truy vấn | TRƯỚC (ms) | SAU (ms) | Tăng tốc | Buffers trước → sau | Index dùng (SAU) | Cảnh báo |
|---|---:|---:|---:|---:|---|---|
| findLatestByUserAndPurpose | 0.04 | 0.03 | 1.2× | 4 → 3 | `idx_email_verifications_user_purpose_created` | — |
| invalidatePendingByUserAndPurpose (UPDATE ... used_at IS NULL) | 0.23 | 0.36 | 0.6× | 172 → 223 | `idx_email_verifications_user_id` | — |
| deleteExpiredBefore (cron dọn) | 4.60 | 0.35 | 13.0× | 727 → 557 | `idx_email_verifications_expires_at` | — |

## refresh_tokens

| Truy vấn | TRƯỚC (ms) | SAU (ms) | Tăng tốc | Buffers trước → sau | Index dùng (SAU) | Cảnh báo |
|---|---:|---:|---:|---:|---|---|
| revokeAllActiveByUserId | 0.04 | 0.02 | 1.6× | 4 → 2 | `idx_refresh_tokens_active_user` | — |

## users

| Truy vấn | TRƯỚC (ms) | SAU (ms) | Tăng tốc | Buffers trước → sau | Index dùng (SAU) | Cảnh báo |
|---|---:|---:|---:|---:|---|---|
| findVerifiedUsersBatch (keyset theo id) — bảng nhỏ, planner có thể chọn Seq Scan | 0.12 | 0.10 | 1.2× | 6 → 6 | — | Seq Scan(users), Sort |

## OFFSET sâu vs CURSOR (schema SAU)

| Danh sách | OFFSET (ms) | CURSOR (ms) | Tăng tốc | Buffers OFFSET → CURSOR |
|---|---:|---:|---:|---:|
| saved_readings · pinnedFirst | 39.5 | 0.07 | 541.6× | 2272 → 26 |
| saved_readings · createdAt_desc | 14.4 | 0.06 | 253.1× | 2272 → 26 |
| ai_sessions · updated_at DESC | 6.57 | 0.04 | 177.5× | 1073 → 4 |
| family_members · createdAt_desc | 1.26 | 0.05 | 24.7× | 53 → 25 |

## Index cũ bị phủ hoàn toàn — xác nhận trước khi xóa

| Index ứng viên | Thay thế bởi | Có trong plan SAU? | Hồi quy khi DROP (≤ 1.5× + 0.5ms) | Kết luận |
|---|---|---|---|---|
| `idx_ai_sessions_user_created` | `idx_ai_sessions_user_updated` | không | không | **AN TOÀN ĐỂ XÓA** |
| `idx_email_verifications_user_id` | `idx_email_verifications_user_purpose_created` | email.invalidate | không | **AN TOÀN ĐỂ XÓA** |
| `idx_family_members_user_id` | `idx_family_members_user_created` | family.offset.deep | không | **AN TOÀN ĐỂ XÓA** |
| `idx_email_verifications_pending_partial` | `idx_email_verifications_user_purpose_created` | không | không | **AN TOÀN ĐỂ XÓA** |
| `idx_refresh_tokens_active_user` | `idx_refresh_tokens_user_id` | refresh.revoke.all | không | **AN TOÀN ĐỂ XÓA** |

## Plan chi tiết (SAU) — EXPLAIN (ANALYZE, BUFFERS)

<details><summary>saved.pinned.offset.p1 — pinnedFirst · OFFSET trang 1 (savedReading.listByUser)</summary>

```text
Limit  (cost=0.41..8.87 rows=20 width=45) (actual time=0.012..0.024 rows=20.00 loops=1)
  Buffers: shared hit=23
  ->  Index Scan using idx_saved_readings_user_pinned_created on saved_readings  (cost=0.41..8531.74 rows=20171 width=45) (actual time=0.012..0.021 rows=20.00 loops=1)
        Index Cond: (user_id = '00821dd6-9dbe-48b0-94a5-46b7d0b3276e'::uuid)
        Index Searches: 1
        Buffers: shared hit=23
Planning Time: 0.094 ms
Execution Time: 0.036 ms
```
</details>

<details><summary>saved.pinned.offset.deep — pinnedFirst · OFFSET sâu (16174)</summary>

```text
Limit  (cost=4379.69..4379.74 rows=20 width=45) (actual time=40.867..40.871 rows=20.00 loops=1)
  Buffers: shared hit=2272
  ->  Sort  (cost=4339.25..4389.68 rows=20171 width=45) (actual time=39.096..40.192 rows=16194.00 loops=1)
        Sort Key: is_pinned DESC, created_at DESC, id
        Sort Method: quicksort  Memory: 2190kB
        Buffers: shared hit=2272
        ->  Seq Scan on saved_readings  (cost=0.00..2897.03 rows=20171 width=45) (actual time=0.576..6.434 rows=20218.00 loops=1)
              Filter: (user_id = '00821dd6-9dbe-48b0-94a5-46b7d0b3276e'::uuid)
              Rows Removed by Filter: 29784
              Buffers: shared hit=2272
Planning Time: 0.132 ms
Execution Time: 41.278 ms
```
</details>

<details><summary>saved.pinned.cursor.deep — pinnedFirst · CURSOR cùng vị trí sâu (listKeysetByUser)</summary>

```text
Limit  (cost=15.69..15.74 rows=21 width=57) (actual time=0.042..0.044 rows=21.00 loops=1)
  Buffers: shared hit=26
  ->  Sort  (cost=15.69..15.74 rows=21 width=57) (actual time=0.041..0.042 rows=21.00 loops=1)
        Sort Key: saved_readings.is_pinned DESC, saved_readings.created_at DESC, saved_readings.id
        Sort Method: quicksort  Memory: 27kB
        Buffers: shared hit=26
        ->  Limit  (cost=0.41..15.22 rows=21 width=57) (actual time=0.015..0.036 rows=21.00 loops=1)
              Buffers: shared hit=26
              ->  Index Only Scan using idx_saved_readings_user_pinned_created on saved_readings  (cost=0.41..2144.96 rows=3041 width=57) (actual time=0.015..0.034 rows=21.00 loops=1)
                    Index Cond: ((user_id = '00821dd6-9dbe-48b0-94a5-46b7d0b3276e'::uuid) AND (is_pinned = false) AND (created_at <= '2025-05-29 14:07:55.017438+07'::timestamp with time zone))
                    Filter: ((created_at < '2025-05-29 14:07:55.017438+07'::timestamp with time zone) OR (id > '4dedef08-1d8f-4c68-9ad9-2ab0bb578860'::uuid))
                    Rows Removed by Filter: 1
                    Heap Fetches: 22
                    Index Searches: 1
                    Buffers: shared hit=26
Planning Time: 0.117 ms
Execution Time: 0.056 ms
```
</details>

<details><summary>saved.pinned.cursor.inpinned — pinnedFirst · CURSOR trong nhóm ghim (UNION ALL 2 nhóm)</summary>

```text
Limit  (cost=24.58..24.63 rows=21 width=57) (actual time=0.127..0.130 rows=21.00 loops=1)
  Buffers: shared hit=51
  ->  Sort  (cost=24.58..24.68 rows=42 width=57) (actual time=0.126..0.128 rows=21.00 loops=1)
        Sort Key: saved_readings.is_pinned DESC, saved_readings.created_at DESC, saved_readings.id
        Sort Method: quicksort  Memory: 30kB
        Buffers: shared hit=51
        ->  Append  (cost=0.41..23.45 rows=42 width=57) (actual time=0.022..0.114 rows=42.00 loops=1)
              Buffers: shared hit=51
              ->  Limit  (cost=0.41..16.87 rows=21 width=57) (actual time=0.022..0.063 rows=21.00 loops=1)
                    Buffers: shared hit=26
                    ->  Index Only Scan using idx_saved_readings_user_pinned_created on saved_readings  (cost=0.41..317.72 rows=405 width=57) (actual time=0.021..0.061 rows=21.00 loops=1)
                          Index Cond: ((user_id = '00821dd6-9dbe-48b0-94a5-46b7d0b3276e'::uuid) AND (is_pinned = true) AND (created_at <= '2026-12-15 14:36:11.125556+07'::timestamp with time zone))
                          Filter: ((created_at < '2026-12-15 14:36:11.125556+07'::timestamp with time zone) OR (id > 'f7277609-344a-4aec-890b-8c42a6d7e555'::uuid))
                          Rows Removed by Filter: 1
                          Heap Fetches: 22
                          Index Searches: 1
                          Buffers: shared hit=26
              ->  Limit  (cost=0.41..6.37 rows=21 width=57) (actual time=0.009..0.047 rows=21.00 loops=1)
                    Buffers: shared hit=25
                    ->  Index Only Scan using idx_saved_readings_user_pinned_created on saved_readings saved_readings_1  (cost=0.41..5599.41 rows=19751 width=57) (actual time=0.009..0.045 rows=21.00 loops=1)
                          Index Cond: ((user_id = '00821dd6-9dbe-48b0-94a5-46b7d0b3276e'::uuid) AND (is_pinned = false))
                          Heap Fetches: 21
                          Index Searches: 1
                          Buffers: shared hit=25
Planning Time: 0.279 ms
Execution Time: 0.153 ms
```
</details>

<details><summary>saved.created.offset.deep — createdAt_desc · OFFSET sâu (16174)</summary>

```text
Limit  (cost=4379.69..4379.74 rows=20 width=44) (actual time=14.496..14.500 rows=20.00 loops=1)
  Buffers: shared hit=2272
  ->  Sort  (cost=4339.25..4389.68 rows=20171 width=44) (actual time=12.614..13.862 rows=16194.00 loops=1)
        Sort Key: created_at DESC, id
        Sort Method: quicksort  Memory: 2190kB
        Buffers: shared hit=2272
        ->  Seq Scan on saved_readings  (cost=0.00..2897.03 rows=20171 width=44) (actual time=0.493..6.538 rows=20218.00 loops=1)
              Filter: (user_id = '00821dd6-9dbe-48b0-94a5-46b7d0b3276e'::uuid)
              Rows Removed by Filter: 29784
              Buffers: shared hit=2272
Planning Time: 0.119 ms
Execution Time: 14.852 ms
```
</details>

<details><summary>saved.created.cursor.deep — createdAt_desc · CURSOR cùng vị trí sâu</summary>

```text
Limit  (cost=0.41..53.93 rows=21 width=56) (actual time=0.014..0.034 rows=21.00 loops=1)
  Buffers: shared hit=26
  ->  Index Only Scan using idx_saved_readings_user_created on saved_readings  (cost=0.41..2079.77 rows=816 width=56) (actual time=0.013..0.032 rows=21.00 loops=1)
        Index Cond: ((user_id = '00821dd6-9dbe-48b0-94a5-46b7d0b3276e'::uuid) AND (created_at <= '2025-05-26 16:56:30.513713+07'::timestamp with time zone))
        Filter: ((created_at < '2025-05-26 16:56:30.513713+07'::timestamp with time zone) OR (id > 'fe54e015-fe40-4553-9029-0b2992833a11'::uuid))
        Rows Removed by Filter: 1
        Heap Fetches: 22
        Index Searches: 1
        Buffers: shared hit=26
Planning:
  Buffers: shared hit=5
Planning Time: 0.117 ms
Execution Time: 0.044 ms
```
</details>

<details><summary>saved.pinned.feature.p1 — pinnedFirst + lọc feature · trang 1</summary>

```text
Limit  (cost=0.41..51.90 rows=20 width=45) (actual time=0.010..0.050 rows=20.00 loops=1)
  Buffers: shared hit=136
  ->  Index Scan using idx_saved_readings_user_pinned_created on saved_readings  (cost=0.41..8582.17 rows=3334 width=45) (actual time=0.009..0.048 rows=20.00 loops=1)
        Index Cond: (user_id = '00821dd6-9dbe-48b0-94a5-46b7d0b3276e'::uuid)
        Filter: (feature = 'sim'::feature_type)
        Rows Removed by Filter: 112
        Index Searches: 1
        Buffers: shared hit=136
Planning Time: 0.082 ms
Execution Time: 0.060 ms
```
</details>

<details><summary>saved.count.pinned — COUNT bản ghi đã ghim (countPinnedByUser)</summary>

```text
Aggregate  (cost=38.77..38.78 rows=1 width=8) (actual time=0.111..0.111 rows=1.00 loops=1)
  Buffers: shared hit=230
  ->  Index Only Scan using idx_saved_readings_user_pinned_partial on saved_readings  (cost=0.28..37.72 rows=420 width=0) (actual time=0.006..0.091 rows=414.00 loops=1)
        Index Cond: (user_id = '00821dd6-9dbe-48b0-94a5-46b7d0b3276e'::uuid)
        Heap Fetches: 414
        Index Searches: 1
        Buffers: shared hit=230
Planning Time: 0.064 ms
Execution Time: 0.120 ms
```
</details>

<details><summary>ai.offset.deep — updated_at DESC, id DESC · OFFSET sâu (8015) (aiSession.listByUser)</summary>

```text
Limit  (cost=2072.24..2072.27 rows=15 width=44) (actual time=6.631..6.635 rows=15.00 loops=1)
  Buffers: shared hit=1073
  ->  Sort  (cost=2052.20..2077.25 rows=10019 width=44) (actual time=5.672..6.316 rows=8030.00 loops=1)
        Sort Key: updated_at DESC, id DESC
        Sort Method: quicksort  Memory: 1089kB
        Buffers: shared hit=1073
        ->  Seq Scan on ai_sessions  (cost=0.00..1386.41 rows=10019 width=44) (actual time=0.217..2.732 rows=10019.00 loops=1)
              Filter: (user_id = '00821dd6-9dbe-48b0-94a5-46b7d0b3276e'::uuid)
              Rows Removed by Filter: 15054
              Buffers: shared hit=1073
Planning Time: 0.103 ms
Execution Time: 6.895 ms
```
</details>

<details><summary>ai.cursor.deep — updated_at DESC, id DESC · CURSOR cùng vị trí sâu</summary>

```text
Limit  (cost=0.41..3.98 rows=16 width=56) (actual time=0.023..0.039 rows=16.00 loops=1)
  Buffers: shared hit=4
  ->  Index Only Scan using idx_ai_sessions_user_updated on ai_sessions  (cost=0.41..381.84 rows=1711 width=56) (actual time=0.022..0.037 rows=16.00 loops=1)
        Index Cond: ((user_id = '00821dd6-9dbe-48b0-94a5-46b7d0b3276e'::uuid) AND (updated_at <= '2025-06-04 16:24:06.54842+07'::timestamp with time zone))
        Filter: ((updated_at < '2025-06-04 16:24:06.54842+07'::timestamp with time zone) OR (id < 'd924c3d7-5b42-4e29-bc9f-258c0dc2c3b3'::uuid))
        Rows Removed by Filter: 1
        Heap Fetches: 0
        Index Searches: 1
        Buffers: shared hit=4
Planning Time: 0.146 ms
Execution Time: 0.056 ms
```
</details>

<details><summary>ai.feature.p1 — lọc feature · trang 1</summary>

```text
Limit  (cost=0.41..15.02 rows=15 width=44) (actual time=0.010..0.017 rows=15.00 loops=1)
  Buffers: shared hit=18
  ->  Index Scan using idx_ai_sessions_user_feature_updated on ai_sessions  (cost=0.41..2476.53 rows=2543 width=44) (actual time=0.010..0.016 rows=15.00 loops=1)
        Index Cond: ((user_id = '00821dd6-9dbe-48b0-94a5-46b7d0b3276e'::uuid) AND (feature = 'sim'::feature_type))
        Index Searches: 1
        Buffers: shared hit=18
Planning Time: 0.063 ms
Execution Time: 0.026 ms
```
</details>

<details><summary>family.offset.deep — created_at DESC, id ASC · OFFSET sâu (2492) (familyMember.listByUser)</summary>

```text
Limit  (cost=354.31..354.36 rows=20 width=97) (actual time=1.682..1.685 rows=20.00 loops=1)
  Buffers: shared hit=53
  ->  Sort  (cost=348.08..355.86 rows=3115 width=97) (actual time=1.440..1.564 rows=2512.00 loops=1)
        Sort Key: created_at DESC, id
        Sort Method: quicksort  Memory: 510kB
        Buffers: shared hit=53
        ->  Index Scan using idx_family_members_user_id on family_members  (cost=0.28..167.33 rows=3115 width=97) (actual time=0.013..0.473 rows=3115.00 loops=1)
              Index Cond: (user_id = '00821dd6-9dbe-48b0-94a5-46b7d0b3276e'::uuid)
              Index Searches: 1
              Buffers: shared hit=53
Planning Time: 0.091 ms
Execution Time: 1.763 ms
```
</details>

<details><summary>family.cursor.deep — created_at DESC, id ASC · CURSOR cùng vị trí sâu</summary>

```text
Limit  (cost=0.28..51.70 rows=21 width=56) (actual time=0.017..0.064 rows=21.00 loops=1)
  Buffers: shared hit=25
  ->  Index Only Scan using idx_family_members_user_created on family_members  (cost=0.28..325.90 rows=133 width=56) (actual time=0.016..0.061 rows=21.00 loops=1)
        Index Cond: ((user_id = '00821dd6-9dbe-48b0-94a5-46b7d0b3276e'::uuid) AND (created_at <= '2025-05-28 18:23:25.17056+07'::timestamp with time zone))
        Filter: ((created_at < '2025-05-28 18:23:25.17056+07'::timestamp with time zone) OR (id > 'fbe22328-cb80-4ece-ae65-33045c4626a8'::uuid))
        Rows Removed by Filter: 1
        Heap Fetches: 22
        Index Searches: 1
        Buffers: shared hit=25
Planning:
  Buffers: shared hit=4
Planning Time: 0.146 ms
Execution Time: 0.080 ms
```
</details>

<details><summary>email.latest — findLatestByUserAndPurpose</summary>

```text
Limit  (cost=0.29..2.27 rows=1 width=134) (actual time=0.015..0.015 rows=1.00 loops=1)
  Buffers: shared hit=3
  ->  Index Scan using idx_email_verifications_user_purpose_created on email_verifications  (cost=0.29..79.59 rows=40 width=134) (actual time=0.014..0.014 rows=1.00 loops=1)
        Index Cond: ((user_id = '2753e4cf-26ec-41c9-aa0b-f7ec9a348946'::uuid) AND ((purpose)::text = 'verify_email'::text))
        Index Searches: 1
        Buffers: shared hit=3
Planning Time: 0.091 ms
Execution Time: 0.025 ms
```
</details>

<details><summary>email.invalidate — invalidatePendingByUserAndPurpose (UPDATE ... used_at IS NULL)</summary>

```text
Update on email_verifications  (cost=0.29..10.32 rows=0 width=0) (actual time=0.326..0.326 rows=0.00 loops=1)
  Buffers: shared hit=218
  ->  Index Scan using idx_email_verifications_user_id on email_verifications  (cost=0.29..10.32 rows=12 width=14) (actual time=0.015..0.027 rows=11.00 loops=1)
        Index Cond: (user_id = '2753e4cf-26ec-41c9-aa0b-f7ec9a348946'::uuid)
        Filter: ((used_at IS NULL) AND ((purpose)::text = 'verify_email'::text))
        Rows Removed by Filter: 39
        Index Searches: 1
        Buffers: shared hit=7
Planning Time: 0.089 ms
Execution Time: 0.345 ms
```
</details>

<details><summary>email.delete.expired — deleteExpiredBefore (cron dọn)</summary>

```text
Delete on email_verifications  (cost=18.86..425.62 rows=0 width=0) (actual time=0.315..0.316 rows=0.00 loops=1)
  Buffers: shared hit=557
  ->  Bitmap Heap Scan on email_verifications  (cost=18.86..425.62 rows=331 width=6) (actual time=0.054..0.192 rows=326.00 loops=1)
        Recheck Cond: (expires_at < (now() - '29 days'::interval))
        Heap Blocks: exact=228
        Buffers: shared hit=231
        ->  Bitmap Index Scan on idx_email_verifications_expires_at  (cost=0.00..18.77 rows=331 width=0) (actual time=0.028..0.028 rows=326.00 loops=1)
              Index Cond: (expires_at < (now() - '29 days'::interval))
              Index Searches: 1
              Buffers: shared hit=3
Planning Time: 0.071 ms
Execution Time: 0.330 ms
```
</details>

<details><summary>refresh.revoke.all — revokeAllActiveByUserId</summary>

```text
Update on refresh_tokens  (cost=0.28..8.36 rows=0 width=0) (actual time=0.007..0.007 rows=0.00 loops=1)
  Buffers: shared hit=2
  ->  Index Scan using idx_refresh_tokens_active_user on refresh_tokens  (cost=0.28..8.36 rows=4 width=15) (actual time=0.006..0.007 rows=0.00 loops=1)
        Index Cond: (user_id = '2753e4cf-26ec-41c9-aa0b-f7ec9a348946'::uuid)
        Filter: (NOT is_revoked)
        Index Searches: 1
        Buffers: shared hit=2
Planning Time: 0.069 ms
Execution Time: 0.020 ms
```
</details>

<details><summary>users.verified.batch — findVerifiedUsersBatch (keyset theo id) — bảng nhỏ, planner có thể chọn Seq Scan</summary>

```text
Limit  (cost=12.33..12.52 rows=78 width=41) (actual time=0.071..0.082 rows=82.00 loops=1)
  Buffers: shared hit=6
  ->  Sort  (cost=12.33..12.52 rows=78 width=41) (actual time=0.070..0.074 rows=82.00 loops=1)
        Sort Key: id
        Sort Method: quicksort  Memory: 30kB
        Buffers: shared hit=6
        ->  Seq Scan on users  (cost=0.00..9.88 rows=78 width=41) (actual time=0.012..0.048 rows=82.00 loops=1)
              Filter: (is_verified AND (id > '80000000-0000-0000-0000-000000000000'::uuid))
              Rows Removed by Filter: 228
              Buffers: shared hit=6
Planning Time: 0.082 ms
Execution Time: 0.095 ms
```
</details>
