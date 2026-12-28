# Báo cáo Kiểm toán Kỹ thuật Đợt 28/12 (`dev`)

- **Ngày kiểm toán:** 28/12/2026
- **Nhánh mục tiêu:** `dev`
- **Phạm vi:** Lõi tính toán `packages/shared-engines` (`qa-1..qa-5`), Database & Reminder (`db-1`, `db-2`), Dữ liệu Nhân vật & Tài nguyên Lịch (`data-1`, `data-2`, `data-4`).

---

## 1. Kiểm toán Lõi Huyền học & Kiểm thử `TZ=UTC` (`qa-1..qa-5`)

| Mã | Hạng mục kiểm tra | Trạng thái | Ghi nhận & Xử lý |
| :--- | :--- | :---: | :--- |
| `qa-1` | Chuẩn Âm lịch Việt Nam (`UTC+7`) & 4 mốc lệch lịch VN vs TQ (`UTC+8`) | **PASS** | Đối chiếu khớp 100% với `@dqcai/vn-lunar` và kiểm thử 2 chiều `Solar <-> Lunar` tại cả 4 mốc lịch sử điểm Sóc rơi vào khung `23:00–24:00 GMT+7`: `1985-01-21` (`01/01/1985` VN vs `01/12/1984` TQ), `2007-02-17` (`01/01/2007` VN vs `30/12/2006` TQ), `2020-12-14` (`01/11/2020` VN vs `30/10/2020` TQ), `2030-02-02` (`01/01/2030` VN vs `30/12/2029` TQ). |
| `qa-2` | `DestinyEngine.buildDestinyProfile` quanh giao tiết Lập Xuân `04/02/2027 08:46 +07:00` | **ĐÃ VÁ & PASS** | **Nguyên nhân:** Engine cũ chỉ đọc `birthHourKey` (khi truyền `birthHour`/`birthMinute` hoặc `Date`/ISO bị rơi về `12:00` trưa làm nhảy sớm sang `Đinh Mùi` lúc `08:40`) và truyền trực tiếp giờ VN vào bảng `jieQi` `UTC+8` của `lunar-javascript`.<br>**Khắc phục:** Bổ sung giải mã `birthHour`, `birthMinute`, `hour`, `minute`, `Date` (`UTC+7`) và chuỗi ISO; quy đổi mốc xét Tiết Khí từ `GMT+7` sang `UTC+8` theo độ phân giải phút cho Trụ Năm & Trụ Tháng trong khi giữ Trụ Ngày & Trụ Giờ theo giờ địa phương VN. Trước `08:46` (`08:40`, `08:45`) giữ đúng năm `Bính Ngọ` (tháng `Tân Sửu`, ÂL `28/12/2026`, đồng bộ `PhiTinhEngine`); từ `08:46` trở đi chuyển sang `Đinh Mùi` (tháng `Nhâm Dần`). Giữ tương thích ngược 100% với caller dùng `birthHourKey`. |
| `qa-3` | `KyMonEngine.buildChart` nhận `Date` object dưới môi trường `TZ=UTC` quanh Đông Chí `22/12/2026 ~03:50 +07:00` | **ĐÃ VÁ & PASS** | **Nguyên nhân:** `computeFourPillars` gọi `getFullYear()/getDate()/getHours()` theo giờ cục bộ OS nên dưới `TZ=UTC` bị lùi 7 tiếng về tối `21/12` (giờ Tuất/Hợi), khiến cả `03:30+07:00` lẫn `04:00+07:00` kẹt ở `Âm Độn`.<br>**Khắc phục:** Chuẩn hóa mọi `Date`/timestamp/ISO string sang thành phần ngày giờ Việt Nam (`UTC+7`) qua `normalizeVietnamDateInput`. Mốc `2026-12-22T03:30:00+07:00` giữ đúng giờ Dần `Âm Độn`, mốc `2026-12-22T04:00:00+07:00` chuyển sang `Dương Độn` (Đông Chí `270°`), đồng bộ cả Node CJS (`index.js`) và Browser ESM (`browser.mjs`). Đã rà soát `apps/api/src/services/kymon.service.js`: tầng API truyền plain object `{ year, month, day, hour, minute }` an toàn. |
| `qa-4` | Huyền Không Phi Tinh (`PhiTinhEngine`) & Phong Thủy SIM (`SimEngine`) | **PASS** | Tinh bàn Thời Không 4 lớp, Cung Phi Bát Trạch (kể cả ngày sinh trước Tết Nguyên Đán), Tinh Bàn Nhà Ở Vận 9 (Hạ Quái / Thế Quái Kiêm hướng) và chấm điểm SIM 4 tầng kết hợp `DestinyEngine.simUserProfile` hoạt động độc lập múi giờ OS. |
| `qa-5` | Kiểm thử tổng thể `TZ=UTC npm run test:engines` (Node CJS + Browser ESM) | **PASS** | Toàn bộ bộ test chạy dưới `TZ=UTC` đạt **PASS 100%**: `SimEngine` (`14/14`), `KyMonEngine` (`11/11`), `LunarEngine • PhiTinhEngine • DestinyEngine` (`10/10`, gồm kiểm chứng chéo `browser.mjs`). |

---

## 2. Kiểm toán Database & Lịch nhắc (`db-1`, `db-2`)

- **`db-1` — PASS (kèm gia cố `LunarEngine.convertLunar2Solar`):**
  - Ở tầng nghiệp vụ Backend, `reminder.service.js` đã xử lý kẹp ngày `30 → 29` khi tính kỳ nhắc Âm lịch rơi vào tháng thiếu.
  - Ở tầng lõi `packages/shared-engines/engines/lunar-engine.js`, đã vá dứt điểm lỗi tràn tháng của `LunarEngine.convertLunar2Solar(30, 12, 2026, 0)` (tháng Chạp Bính Ngọ thiếu 29 ngày, trước đây trả tràn sang `06/02/2027` — Mùng 1 Tết Đinh Mùi):
    - Kiểm tra sĩ số ngày thực tế của tháng Âm lịch qua `getLunarMonthDays(lunarMonth, lunarYear, lunarLeap, timeZone)` (`29` hoặc `30` ngày).
    - Mặc định kẹp an toàn ngày `30` của tháng thiếu về ngày cuối tháng (`29/12/2026 ÂL` = `05/02/2027 DL`) kèm cờ `{ clamped: true, requestedLunarDay: 30, effectiveLunarDay: 29, monthDays: 29 }`.
    - Hỗ trợ tùy chọn `{ strict: true }` (hoặc `{ clamp: false }`) để trả `{ sDay: 0, sMonth: 0, sYear: 0 }` cho caller cần kiểm tra nghiêm ngặt; giữ nguyên cấu trúc `{ sDay, sMonth, sYear }` cho mọi ngày hợp lệ để tương thích ngược tuyệt đối.
- **`db-2` — PASS:**
  - Thiết kế lược đồ cơ sở dữ liệu phân tách rõ ràng kiểu ngày lịch thuần `@db.Date` và kiểu dấu thời gian tuyệt đối `@db.Timestamptz(6)`, không bị lệch ngày do chuyển đổi múi giờ.

---

## 3. Kiểm toán Dữ liệu Nhân vật & Tài nguyên Lịch (`data-1`, `data-2`, `data-4`)

- **`data-1` (`figures.json`) — PASS:**
  - Tổng cộng **246 nhân vật**, toàn vẹn khóa định danh với **`0` trùng `id`** và **`0` trùng `slug`**.
- **`data-2` (Chuẩn hóa tên tệp cover nhân vật) — CẦN DỌN SAU:**
  - Ghi nhận **3 typo tên cover** cần chuẩn hóa ở đợt dọn dữ liệu tiếp theo:
    1. `nguyen-van-huyen`
    2. `dai-phuong-trang`
    3. `vu-xua-thieu`
- **`data-4` (Tài nguyên lịch tháng & ảnh bìa) — GHI CHÚ ĐỒNG BỘ REPO:**
  - Tệp dữ liệu `month-01.json` và thư mục `calendar-covers/` hiện **chưa được đưa vào repo**.
