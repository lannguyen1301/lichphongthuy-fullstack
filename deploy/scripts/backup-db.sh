#!/usr/bin/env bash
# ============================================================================
# SCRIPT CRON SAO LƯU POSTGRESQL 18 — LỊCH PHONG THỦY V2
# - Xuất dump bằng pg_dump, nén .sql.gz với quyền 600 (umask 077)
# - Ghi qua tệp tạm + kiểm tra toàn vẹn gzip trước khi chốt để tránh bản sao lưu rỗng
# - Tự động xoay vòng giữ lại 14 ngày gần nhất
# ============================================================================
set -euo pipefail
umask 077

export PATH="/usr/lib/postgresql/18/bin:/usr/local/bin:/usr/bin:/bin:${PATH:-}"
export TZ="${TZ:-Asia/Ho_Chi_Minh}"

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT_DIR/apps/api/.env}"

read_env_var() {
  local key="$1"
  local file="$2"
  if [[ ! -f "$file" ]]; then
    return 0
  fi
  local line
  line="$(grep -E "^[[:space:]]*${key}=" "$file" | tail -n 1 || true)"
  if [[ -z "$line" ]]; then
    return 0
  fi
  local val="${line#*=}"
  val="${val%$'\r'}"
  # Gỡ cặp ngoặc kép hoặc ngoặc đơn bao ngoài (nếu có)
  if [[ "$val" =~ ^\"(.*)\"$ ]]; then
    val="${BASH_REMATCH[1]}"
  elif [[ "$val" =~ ^\'(.*)\'$ ]]; then
    val="${BASH_REMATCH[1]}"
  fi
  printf '%s' "$val"
}

DB_HOST="${DB_HOST:-$(read_env_var DB_HOST "$ENV_FILE")}"
DB_PORT="${DB_PORT:-$(read_env_var DB_PORT "$ENV_FILE")}"
DB_USER="${DB_USER:-$(read_env_var DB_USER "$ENV_FILE")}"
DB_PASSWORD="${DB_PASSWORD:-$(read_env_var DB_PASSWORD "$ENV_FILE")}"
DB_NAME="${DB_NAME:-$(read_env_var DB_NAME "$ENV_FILE")}"
DATABASE_URL="${DATABASE_URL:-$(read_env_var DATABASE_URL "$ENV_FILE")}"
PG_DUMP_PATH="${PG_DUMP_PATH:-$(read_env_var PG_DUMP_PATH "$ENV_FILE")}"

RAW_BACKUP_DIR="${BACKUP_DIR:-$(read_env_var BACKUP_DIR "$ENV_FILE")}"
RAW_RETENTION="${BACKUP_DB_RETENTION_DAYS:-$(read_env_var BACKUP_RETENTION_DAYS "$ENV_FILE")}"

DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-5432}"
DB_USER="${DB_USER:-lpt_prod}"
DB_NAME="${DB_NAME:-lichphongthuy_prod}"
RETENTION_DAYS="${RAW_RETENTION:-14}"

if [[ -z "$RAW_BACKUP_DIR" ]]; then
  TARGET_BACKUP_DIR="/var/backups/lichphongthuy"
elif [[ "$RAW_BACKUP_DIR" = /* ]]; then
  TARGET_BACKUP_DIR="$RAW_BACKUP_DIR"
else
  TARGET_BACKUP_DIR="$ROOT_DIR/apps/api/${RAW_BACKUP_DIR#./}"
fi

PG_DUMP_BIN="${PG_DUMP_PATH:-$(command -v pg_dump || true)}"
if [[ -z "$PG_DUMP_BIN" || ! -x "$PG_DUMP_BIN" ]]; then
  echo "[Backup LỖI] Không tìm thấy pg_dump trong PATH hoặc PG_DUMP_PATH." >&2
  exit 1
fi

mkdir -p "$TARGET_BACKUP_DIR"

TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
TEMP_FILE="${TARGET_BACKUP_DIR}/.${DB_NAME}_${TIMESTAMP}.sql.gz.tmp"
FINAL_FILE="${TARGET_BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.sql.gz"

cleanup_temp() {
  rm -f "$TEMP_FILE"
}
trap cleanup_temp EXIT

echo "[Backup] Bắt đầu sao lưu PostgreSQL -> $FINAL_FILE"

if [[ -n "$DATABASE_URL" ]]; then
  # Loại bỏ tham số ?schema=public của Prisma vì pg_dump gốc không chấp nhận query param này
  CLEAN_DB_URL="$(printf '%s' "$DATABASE_URL" | sed -E 's/[?&]schema=[^&]*//g; s/\?$//')"
  "$PG_DUMP_BIN" "$CLEAN_DB_URL" \
    --no-owner \
    --no-privileges \
    --clean \
    --if-exists \
    --format=plain | gzip -9 > "$TEMP_FILE"
else
  PGPASSWORD="$DB_PASSWORD" "$PG_DUMP_BIN" \
    -h "$DB_HOST" \
    -p "$DB_PORT" \
    -U "$DB_USER" \
    -d "$DB_NAME" \
    --no-owner \
    --no-privileges \
    --clean \
    --if-exists \
    --format=plain | gzip -9 > "$TEMP_FILE"
fi

if [[ ! -s "$TEMP_FILE" ]] || ! gzip -t "$TEMP_FILE"; then
  echo "[Backup LỖI] Tệp nén sao lưu rỗng hoặc hỏng kiểm tra toàn vẹn gzip." >&2
  exit 1
fi

mv "$TEMP_FILE" "$FINAL_FILE"
FILE_SIZE="$(du -h "$FINAL_FILE" | awk '{print $1}')"
echo "[Backup] Hoàn tất: $FINAL_FILE ($FILE_SIZE)"

echo "[Backup] Xoay vòng xóa bản sao lưu cũ hơn ${RETENTION_DAYS} ngày tại $TARGET_BACKUP_DIR..."
find "$TARGET_BACKUP_DIR" -maxdepth 1 -type f -name "*.sql.gz" -mtime +"$RETENTION_DAYS" -print -delete

echo "[Backup] Xong."
