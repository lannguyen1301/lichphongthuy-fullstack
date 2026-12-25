# ARCHITECTURE.md — Cấu trúc dự án & Kịch bản di cư từ v1

## 1. Cấu trúc Monorepo gọn sạch (`E:\lichphongthuy-fullstack`)

```text
lichphongthuy-fullstack/
├── GEMINI.md                     # Luật & ngữ cảnh gốc cho Antigravity
├── ROADMAP-FULLSTACK.md          # Master Checklist 6 chặng (F8)
├── docs/
│   ├── ARCHITECTURE.md           # Tài liệu kiến trúc này
│   └── database.dbml             # Sơ đồ PostgreSQL chuẩn hóa
├── packages/
│   └── shared-engines/           # Lõi tính toán JS thuần (dùng chung cho cả BE & FE)
│       ├── data/                 # Copy từ v1: sim-data.json, kymon-data.json, iching.json, phitinh-data.json...
│       ├── engines/              # Copy từ v1: lunar-engine.js, sim-engine.js, kymon-engine.js, phitinh-engine.js
│       └── tests/                # Copy từ v1: test-sim-engine.js, test-kymon-engine.js
├── apps/
│   ├── api/                      # Backend ExpressJS + PostgreSQL + Prisma + AI Service
│   │   ├── prisma/
│   │   │   └── schema.prisma
│   │   ├── src/
│   │   │   ├── config/           # env.js, db.js, redis.js, mail.js
│   │   │   ├── middlewares/      # auth.middleware.js, error.middleware.js, rateLimit.middleware.js
│   │   │   ├── routes/           # auth.route.js, sim.route.js, kymon.route.js, ai.route.js...
│   │   │   ├── controllers/      # Nhận req, validate, gọi service, trả res chuẩn
│   │   │   ├── services/         # Nghiệp vụ + ai/ (provider adapter: ollama, gemini)
│   │   │   ├── repositories/     # Truy vấn PostgreSQL / Prisma tách biệt
│   │   │   ├── queues/           # Email queue, Cronjob scheduler
│   │   │   └── utils/            # jwt.js, response.js, hash.js
│   │   ├── .env.example
│   │   └── package.json
│   └── web/                      # Frontend ReactJS (Vite -> dễ nâng lên Next.js) + SCSS 7-1 Bento
│       ├── public/
│       │   └── assets/icons/     # Copy toàn bộ icon SVG từ v1
│       ├── src/
│       │   ├── styles/           # Copy trọn hệ SCSS 7-1 (abstracts, base, components, layout, pages, themes)
│       │   ├── components/bento/ # BentoPicker, SlidingPills, GenderToggle, BentoModal, ShareModal
│       │   ├── layouts/          # MainLayout, AuthLayout
│       │   ├── features/         # auth, sim, kymon, phitinh, ai-drawer
│       │   ├── hooks/            # useTheme, useAuth, useAiStream, useDebounce
│       │   ├── services/         # axiosClient (tự động Refresh Token), RTK Query APIs
│       │   └── routes/           # AppRoutes + PrivateRoute
│       └── package.json
└── .gitignore
```

---

## 2. Bộ lệnh tạo dự án mới & copy tài sản từ `E:\lichphongthuy2` (chạy 1 lần trong Git Bash)

```bash
# 1. Tạo thư mục dự án mới tách hẳn bản tĩnh v1
mkdir -p /e/lichphongthuy-fullstack/{docs,packages/shared-engines/{data,engines,tests},apps/api/src/{config,middlewares,routes,controllers,services/ai,repositories,queues,utils},apps/web/src/{styles,components/bento,layouts,features,hooks,services,routes}}
cd /e/lichphongthuy-fullstack
git init -b main

# 2. Copy các engine & JSON đã kiểm thử PASS 100% từ v1 (không động tới repo cũ)
cp /e/lichphongthuy2/assets/js/{lunar-engine,sim-engine,kymon-engine,phitinh-engine}.js packages/shared-engines/engines/ 2>/dev/null || true
cp /e/lichphongthuy2/api/*.json packages/shared-engines/data/ 2>/dev/null || true
cp /e/lichphongthuy2/tests/test-*.js packages/shared-engines/tests/ 2>/dev/null || true

# 3. Copy hệ SCSS 7-1 & Icon SVG sang apps/web
cp -r /e/lichphongthuy2/scss/* apps/web/src/styles/ 2>/dev/null || true
mkdir -p apps/web/public/assets
cp -r /e/lichphongthuy2/assets/icons apps/web/public/assets/ 2>/dev/null || true
cp -r /e/lichphongthuy2/assets/fonts apps/web/public/assets/ 2>/dev/null || true
```

---

## 3. Prompt mở đầu khi bật Antigravity ở thư mục `E:\lichphongthuy-fullstack`

Sau khi giải nén gói handoff này vào `E:\lichphongthuy-fullstack` và mở bằng Antigravity, chỉ cần nhắn câu mở đầu sau:

> Đọc `GEMINI.md`, `ROADMAP-FULLSTACK.md`, `docs/ARCHITECTURE.md` và `docs/database.dbml`.
> Kiểm tra giúp tôi các file đã copy ở Chặng 0, sau đó trình bày kế hoạch chi tiết để triển khai **Chặng 1.1 & 1.2 (PostgreSQL + khung ExpressJS MVCS)** trước khi viết code.
