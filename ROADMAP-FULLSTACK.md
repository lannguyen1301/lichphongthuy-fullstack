# ROADMAP-FULLSTACK.md — Lộ trình Lịch Phong Thủy v2 (Bám sát F8)

> **Quy ước sử dụng:** Làm xong và kiểm thử đạt mục nào thì đánh dấu `[x]` vào mục đó. Mỗi phiên làm việc trên Antigravity chỉ mở đúng 1 mục nhỏ để giữ ngữ cảnh sạch và dễ review.

---

## Chặng 0 — Khởi tạo Repo mới & Di cư tài sản từ v1
- [x] **0.1. Tạo thư mục dự án mới tách biệt v1** (`E:\lichphongthuy-fullstack`), khởi tạo Git (`main`, `dev`) và cấu trúc monorepo (`apps/api`, `apps/web`, `packages/shared-engines`, `docs`).
- [x] **0.2. Di cư lõi đã kiểm thử từ `E:\lichphongthuy2`:** Copy `lunar-engine.js`, `sim-engine.js`, `kymon-engine.js`, `phitinh-engine.js`, `api/*.json`, bộ SCSS 7-1 và `assets/icons` sang đúng vị trí trong repo mới.
- [x] **0.3. Chạy lại bộ unit test v1** (`test-sim-engine.js` 14/14, `test-kymon-engine.js` 10/10) trên repo mới để đảm bảo không gãy lõi toán học.

---

## Chặng 1 — Nền tảng Backend ExpressJS, PostgreSQL & Auth (F8 Day 50–57)
- [x] **1.1. Chốt Database Schema & Tạo DB PostgreSQL:** Review `docs/database.dbml`, tạo database `lichphongthuy_dev` trên PostgreSQL 18 (kiểm tra bằng pgAdmin / TablePlus / DBeaver).
- [x] **1.2. Dựng khung ExpressJS (MVCS + Repository Pattern):** Setup Express, `dotenv`, CORS, alias path, middleware xử lý lỗi tập trung (`errorHandler`), chuẩn hóa response JSON (`{ success, data, message, meta }`).
- [x] **1.3. Authentication cơ bản (Day 53–54):** Đăng ký (`bcrypt` hash password), Đăng nhập trả `accessToken` (15–30 phút) + `refreshToken` (7–30 ngày), Middleware `requireAuth` đọc `Authorization: Bearer`.
- [x] **1.4. Refresh Token Rotation & Blacklist (Day 57):** API `/auth/refresh` cấp lại token mới, thu hồi token cũ khi logout hoặc phát hiện tái sử dụng bất thường.
- [x] **1.5. Verify Email & Queue Jobs (Day 55):** Tạo hàng đợi xử lý nền (Queue) gửi email xác thực tài khoản và email nhắc lịch Rằm / Mùng 1 / ngày ăn chay.
- [x] **1.6. Scheduler & Backup DB (Day 56):** Cronjob tự động gửi nhắc thời vận mỗi sáng và script sao lưu PostgreSQL (`pg_dump`) định kỳ.

---

## Chặng 2 — Prisma ORM & API Lõi Huyền Học (F8 Day 58–59)
- [x] **2.1. Tích hợp Prisma ORM (Day 59):** Chuyển `docs/database.dbml` sang `prisma/schema.prisma`, chạy `prisma migrate dev`, tạo seed dữ liệu mẫu.
- [x] **2.2. API Hồ sơ Bản mệnh & Người thân:** CRUD `/api/v1/profile` và `/api/v1/family-members` (thay thế hoàn toàn `localStorage` của v1, hỗ trợ truy vấn JOIN / thống kê).
- [x] **2.3. API Tra cứu SIM, Kỳ Môn, Phi Tinh & Lịch sử:**
  - **Ghi chú đóng gói `packages/shared-engines`:** Cài npm 2 thư viện lõi `@dqcai/vn-lunar` và `lunar-javascript`; đồng thời bọc UMD (`module.exports`, fallback khi không có `window`/`localStorage`) cho `lunar-engine.js` và `phitinh-engine.js`.
  - `POST /api/v1/sim/analyze` & `/compare` (gọi `packages/shared-engines`).
  - `POST /api/v1/kymon/chart` & `/purpose` & `/match-phone`.
  - `GET/POST/DELETE /api/v1/readings` lưu & xem lại các lá số / số SIM yêu thích của người dùng.

---

## Chặng 3 — Frontend ReactJS + SCSS Bento (F8 Bài 45: Day 34–46)
- [x] **3.1. Khởi tạo `apps/web` (Vite + ReactJS + Dart Sass):** Mang trọn bộ `scss/abstracts`, `scss/base`, `scss/themes` sang để giữ nguyên 5 theme Ngũ Hành & Dark Mode; cấu hình Multiple Layouts (`MainLayout`, `AuthLayout`), React Router, Code Splitting (`React.lazy`) và `ErrorBoundary`.
- [ ] **3.2. Xây dựng bộ Shared Bento Components:** Chuyển các component dùng chung thành React Components sạch: `BentoPicker`, `SlidingPills`, `GenderToggle`, `BentoModal`, `ShareModal`, `Sidebar`, `Header` + custom hooks (`useTheme`, `useDebounce`, `useAuth`).
- [ ] **3.3. Kết nối API, Auth Flow & Form Validation:** Setup Axios instance / RTK Query + Redux Persist, tự động refresh token khi gặp lỗi `401`, xây form Đăng nhập / Đăng ký / Hồ sơ bằng `react-hook-form` + `yup`, bảo vệ trang cá nhân bằng `PrivateRoute`.
- [ ] **3.4. Chuyển các trang lõi sang React & Tinh chỉnh Animation:**
  - Trang Tra cứu Phong Thủy SIM (4 tầng + 3 trường phái + 5 ngành nghề + 4 ô hóa giải).
  - Trang Kỳ Môn Độn Giáp (4 Tab Bento + La bàn 24 Sơn + Mặt bằng).
  - Bổ sung chuyển động mượt (Framer Motion / CSS transition) và kiểm tra Responsive Mobile 390px.

---

## Chặng 4 — Tích hợp AI Frontend + Backend (F8 Day 60–61, 67–69)
- [ ] **4.1. AI Service Provider Adapter (Day 60):** Xây `ai.service.js` hỗ trợ đổi giữa **Ollama local** (dev) và **Gemini API / OpenRouter** (prod) qua `.env`; thêm command/pipeline tạo nội dung tri ân lịch sử & luận giải chuẩn cấu trúc.
- [ ] **4.2. Streaming SSE & Context-Aware AI Drawer (Day 61, 67):**
  - Backend: Endpoint `POST /api/v1/ai/consult` chạy Engine tính JSON gốc trước → nhét vào System Prompt → stream SSE về Client + lưu `ai_sessions` / `ai_messages`.
  - Frontend: Drawer "Hỏi AI luận sâu" gắn ngay trên kết quả SIM / Kỳ Môn / Bát Tự, có chip gợi ý 1 chạm, nút Dừng tạo (`AbortController`), Sao chép và nối sang Nghe đọc (TTS).
- [ ] **4.3. AI Agent với Tool Calling (Day 68–69):** Khai báo tools (`analyze_sim`, `build_kymon_chart`, `convert_lunar_date`) để AI Agent tự gọi hàm tính toán chính xác khi người dùng hỏi tự nhiên.

---

## Chặng 5 — Upload, Redis Cache, Tối ưu DB & Nâng cấp Next.js SEO (F8 Bài 50–52)
- [ ] **5.1. Upload Files an toàn (Bài 50):** Upload avatar người dùng & ảnh mặt bằng nhà (kiểm tra MIME/magic bytes, giới hạn dung lượng, đổi tên file an toàn).
- [ ] **5.2. Redis Cache & Rate Limit (Bài 50):** Cache kết quả tra cứu & luận giải AI theo hash đầu vào trong Redis; áp dụng Rate Limit theo IP/User để bảo vệ ngân sách API AI.
- [ ] **5.3. Tối ưu PostgreSQL (Day 77):** Rà soát `EXPLAIN ANALYZE`, bổ sung Composite Index và tối ưu truy vấn phân trang.
- [ ] **5.4. Nâng cấp Next.js App Router cho SEO & Ads (Day 73–76):** Đưa các trang kéo traffic tự nhiên (Lịch Ngày, Kinh Dịch 64 Quẻ, Văn Khấn, Tra cứu SIM, Kỳ Môn) sang SSR/SSG + Metadata/OpenGraph động + Next.js Auth.

---

## Chặng 6 — Bảo mật & Deploy Production (F8 Bài 48 & 53)
- [ ] **6.1. Checklist Bảo mật Production:** Helmet, CORS strict origin, XSS sanitization, chống SQL Injection & CSRF, phân quyền RBAC (`user` / `admin`), kiểm tra không rò rỉ `.env`.
- [ ] **6.2. Triển khai thực tế:** Cấu hình VPS Ubuntu/Linux + Nginx Reverse Proxy + SSL (Let's Encrypt) + PM2 quản lý Node.js (hoặc FE trên Vercel + BE/PostgreSQL/Redis trên VPS).
