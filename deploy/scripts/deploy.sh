#!/usr/bin/env bash
# ============================================================================
# SCRIPT TRIỂN KHAI PRODUCTION — LỊCH PHONG THỦY V2 (All-in-one VPS Ubuntu)
# Cách chạy từ thư mục gốc dự án:
#   ./deploy/scripts/deploy.sh
# Tùy chọn nhánh:
#   DEPLOY_BRANCH=main ./deploy/scripts/deploy.sh
# ============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"

API_ENV_FILE="$ROOT_DIR/apps/api/.env"
WEB_ENV_FILE="$ROOT_DIR/apps/web/.env.production"
PM2_CONFIG="$ROOT_DIR/deploy/pm2/ecosystem.config.cjs"

echo "==> [1/7] Kiểm tra tệp cấu hình môi trường Production..."
if [[ ! -f "$API_ENV_FILE" ]]; then
  echo "[LỖI] Thiếu $API_ENV_FILE (hãy copy từ deploy/env/api.env.production.example)." >&2
  exit 1
fi

if [[ ! -f "$WEB_ENV_FILE" && ! -f "$ROOT_DIR/apps/web/.env" ]]; then
  echo "[LỖI] Thiếu $WEB_ENV_FILE (hãy copy từ deploy/env/web.env.production.example)." >&2
  exit 1
fi

mkdir -p "$ROOT_DIR/logs/pm2"

CURRENT_BRANCH="${DEPLOY_BRANCH:-$(git rev-parse --abbrev-ref HEAD)}"
echo "==> [2/7] Kéo mã nguồn mới nhất từ nhánh '$CURRENT_BRANCH'..."
git pull --ff-only origin "$CURRENT_BRANCH"

echo "==> [3/7] Cài đặt dependencies sạch (npm ci)..."
npm ci

echo "==> [4/7] Kiểm định cấu hình Production & chạy Prisma Migrate Deploy..."
export DATABASE_URL="$(NODE_ENV=production node -e 'const env = require("./apps/api/src/config/env.js"); process.stdout.write(env.db.connectionString);')"
npx prisma generate --schema=apps/api/prisma/schema.prisma
npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma

echo "==> [5/7] Build Frontend Next.js Production (npm run build:web)..."
NODE_ENV=production npm run build:web

echo "==> [6/7] Reload tiến trình PM2 (lpt-api & lpt-web)..."
if pm2 describe lpt-api >/dev/null 2>&1; then
  pm2 reload "$PM2_CONFIG" --update-env
else
  pm2 start "$PM2_CONFIG"
fi
pm2 save

echo "==> [7/7] Kiểm tra Health Check nội bộ..."
wait_for_url() {
  local label="$1"
  local url="$2"
  local max_attempts="${3:-15}"
  local attempt=1

  while (( attempt <= max_attempts )); do
    if curl -sf "$url" >/dev/null; then
      echo "  [OK] $label phản hồi tốt ($url)"
      return 0
    fi
    sleep 2
    (( attempt++ ))
  done

  echo "  [THẤT BẠI] $label không phản hồi sau $((max_attempts * 2))s ($url)" >&2
  echo "  Gợi ý kiểm tra log: pm2 logs --nostream --lines 50" >&2
  return 1
}

wait_for_url "API Health" "http://127.0.0.1:4000/api/v1/health" 15
curl -sf http://127.0.0.1:4000/api/v1/health
echo ""
wait_for_url "Web Next.js" "http://127.0.0.1:3000/" 15
curl -sf http://127.0.0.1:3000/ >/dev/null

echo "==> Triển khai hoàn tất an toàn!"
