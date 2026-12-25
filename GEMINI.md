# GEMINI.md — Quy ước dự án Lịch Phong Thủy Full-stack (v2)

Tài liệu này là bộ luật gốc cho Antigravity khi làm việc trong workspace dự án **Lịch Phong Thủy v2** (`lichphongthuy.vn` — bản Full-stack nâng cấp từ bản tĩnh v1 tại `E:\lichphongthuy2`).

---

## 1. Mục tiêu & Ngữ cảnh dự án

- **Sản phẩm:** Nền tảng Lịch Vạn Niên, Bát Tự, Tử Vi Nam Phái, Huyền Không Phi Tinh, Kỳ Môn Độn Giáp, Tra cứu Phong Thủy SIM và Trợ lý AI luận giải theo ngữ cảnh.
- **Định hướng thương mại:** SEO + tối ưu trải nghiệm Mobile-first (Bento Grid, Luxury Minimalist) để vận hành bền vững bằng doanh thu quảng cáo (Google / Facebook / TikTok Ads).
- **Lộ trình học & làm:** Bám sát giáo trình Full-stack F8 trong file `ROADMAP-FULLSTACK.md`, học/ôn tới đâu áp dụng thẳng vào dự án tới đó, hoàn thiện và kiểm thử từng chặng rồi mới tick `[x]`.

---

## 2. Tech Stack Bắt Buộc

- **Frontend (`apps/web`):**
  - ReactJS (Vite ở Chặng 3, thiết kế component tách biệt router để nâng cấp mượt lên Next.js App Router ở Chặng 5).
  - **CSS:** SCSS thuần theo mô hình **7-1 Pattern + BEM**, kế thừa 100% hệ Design Token Light/Dark Mode & 5 Theme Ngũ Hành (`wood`, `fire`, `earth`, `metal`, `water`) từ bản tĩnh v1.
  - **TUYỆT ĐỐI KHÔNG** cài hay dùng Tailwind CSS, Bootstrap CSS hay Shadcn UI.
  - **State & Form:** Redux Toolkit + RTK Query + Redux Persist (hoặc Axios interceptor Refresh Token), `react-hook-form` + `yup`.
  - **Animation:** Framer Motion / GSAP + tôn trọng `prefers-reduced-motion`.
- **Backend (`apps/api`):**
  - Node.js + ExpressJS theo kiến trúc **MVCS + Repository Pattern** (`routes -> middlewares -> controllers -> services -> repositories`).
  - **Database:** **PostgreSQL 18** (TUYỆT ĐỐI KHÔNG dùng MySQL hay PHP).
  - **ORM:** **Prisma ORM** (khởi tạo từ thiết kế `docs/database.dbml`).
  - **Auth:** JWT (`accessToken` + `refreshToken` + Rotation/Blacklist), Hash password (`bcrypt`), Verify Email qua Queue.
  - **Queue & Cache:** Redis + BullMQ / Queue worker + Cronjob scheduler.
- **Lõi tính toán dùng chung (`packages/shared-engines`):**
  - Kế thừa trực tiếp các engine JS thuần đã kiểm thử PASS 100% từ v1: `lunar-engine.js`, `sim-engine.js`, `kymon-engine.js`, `phitinh-engine.js` và bộ JSON `api/*.json`.
  - **Lưu ý đóng gói ở Chặng 2:** Khi đóng gói `packages/shared-engines` cho Backend Node.js, bắt buộc cài npm 2 thư viện lõi `@dqcai/vn-lunar` và `lunar-javascript`, đồng thời bọc UMD (`module.exports`, xử lý fallback khi không có `window`/`localStorage`) cho `lunar-engine.js` và `phitinh-engine.js`.
- **Tích hợp AI (`apps/api/src/services/ai`):**
  - Dùng mẫu **Provider Adapter**: môi trường Dev ưu tiên **Ollama local** (0 đồng), Production chuyển qua **Gemini API / OpenRouter** chỉ bằng biến `.env`.
  - Giao tiếp stream về Frontend qua **SSE (`text/event-stream`)**.

---

## 3. Nguyên tắc vàng về Huyền học & AI (Bắt buộc tuân thủ)

1. **Deterministic First — Không bao giờ để LLM tự tính toán:**
   - Mọi phép tính Âm/Dương lịch, 24 Tiết Khí GMT+7, Tứ Trụ, Dụng Thần, Bát Cực Linh Số, Quẻ Mai Hoa (Chủ–Hỗ–Biến), 80 Linh Động Số, Cục số Kỳ Môn (Sách Bổ Pháp, Ký Khôn 2) và Phi Tinh **bắt buộc** chạy qua `packages/shared-engines`.
   - AI chỉ nhận JSON kết quả chuẩn từ Engine để luận giải, cá nhân hóa theo ngành nghề, gợi ý hóa giải thực dụng (ốp lưng, hình nền, bàn làm việc, thói quen) và trả lời câu hỏi mở.
2. **Trung lập & Thực dụng:**
   - Không hù dọa mê tín, không ép người dùng đổi SIM hay mua vật phẩm; luôn ưu tiên giải pháp cân bằng thực tế.
3. **Đồng bộ Hệ Ngũ Hành số:**
   - Mặc định dùng **Hậu Thiên Lạc Thư** (`0-1 Thủy, 2-5-8 Thổ, 3-4 Mộc, 6-7 Kim, 9 Hỏa`) để thống nhất giữa SIM, Phi Tinh và Kỳ Môn; giữ tùy chọn chuyển sang **Hà Đồ**.

---

## 4. Quy tắc làm việc cho Antigravity Agent

1. **Thảo luận kiến trúc trước khi viết code:** Với mỗi mục mới trong `ROADMAP-FULLSTACK.md`, trình bày ngắn gọn sơ đồ luồng, danh sách file sẽ tạo/sửa và câu hỏi chốt (nếu có). Chỉ viết code khi chủ dự án xác nhận (`ok`, `chốt`, `code đi`).
2. **Không viết lặp component / helper:** Luôn kiểm tra `packages/shared-engines`, `apps/web/src/components/bento/` và `apps/api/src/utils/` trước khi tạo mới.
3. **Cập nhật tiến độ tự động:** Sau khi kiểm thử pass một hạng mục (Node test / API test / UI build), cập nhật tick `[x]` tương ứng trong `ROADMAP-FULLSTACK.md`.
4. **Phong cách phản hồi:** Thẳng thắn, súc tích, không nịnh hót; đi thẳng vào giải pháp kỹ thuật và chỉ rõ lỗi/rủi ro nếu phát hiện xung đột.
5. **Kiểm tra an toàn:** Không commit `.env`, không lộ API key ra Frontend, luôn validate input đầu vào (chống SQL Injection, XSS, File Upload độc hại).
