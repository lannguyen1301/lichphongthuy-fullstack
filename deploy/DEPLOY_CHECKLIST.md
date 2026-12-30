# Sổ Tay Triển Khai Production (Go-Live Checklist) — `lichphongthuy.vn`

Hướng dẫn thực chiến triển khai Monorepo **Lịch Phong Thủy v2** (`apps/web` Next.js App Router + `apps/api` ExpressJS + PostgreSQL 18 + Redis + Nginx + PM2) lên VPS **Ubuntu 24.04 LTS**.

---

## 1. Chuẩn bị hạ tầng VPS & tường lửa

Chỉ mở các cổng công khai `22` (SSH), `80` (HTTP/ACME), `443` (HTTPS). Tuyệt đối không phơi `3000`, `4000`, `5432`, `6379` ra Internet.

```bash
# 1. Cập nhật hệ thống & cài đặt công cụ nền
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git build-essential ufw nginx certbot python3-certbot-nginx redis-server

# 2. Cài Node.js 22 LTS & PM2
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
node -v && npm -v && pm2 -v

# 3. Cài PostgreSQL 18 (từ PGDG chính thức)
sudo apt install -y postgresql-common
sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
sudo apt install -y postgresql-18
sudo systemctl enable --now postgresql redis-server

# 4. Bật tường lửa UFW
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable
```

---

## 2. Khởi tạo PostgreSQL 18 & thư mục dữ liệu bền vững

```bash
# Tạo mật khẩu mạnh cho DB user
openssl rand -base64 24

# Tạo role & database PostgreSQL 18
sudo -u postgres psql -c "CREATE ROLE lpt_prod WITH LOGIN PASSWORD '<DB_PASSWORD>';"
sudo -u postgres psql -c "CREATE DATABASE lichphongthuy_prod OWNER lpt_prod ENCODING 'UTF8';"

# Thư mục lưu upload & backup nằm ngoài thư mục Git
sudo mkdir -p /var/lib/lichphongthuy/uploads /var/backups/lichphongthuy
sudo chown -R "$USER:$USER" /var/lib/lichphongthuy /var/backups/lichphongthuy
chmod 750 /var/lib/lichphongthuy/uploads /var/backups/lichphongthuy
```

---

## 3. Tải mã nguồn & cấu hình `.env` Production

```bash
git clone <REPO_URL> /var/www/lichphongthuy-fullstack
cd /var/www/lichphongthuy-fullstack

cp deploy/env/api.env.production.example apps/api/.env
cp deploy/env/web.env.production.example apps/web/.env.production
chmod 600 apps/api/.env apps/web/.env.production
```

### Các biến bắt buộc kiểm tra trong `apps/api/.env`
- **JWT Secrets** (sinh 2 chuỗi **khác nhau**, tối thiểu 64 ký tự hex):
  ```bash
  openssl rand -hex 32   # -> JWT_ACCESS_SECRET
  openssl rand -hex 32   # -> JWT_REFRESH_SECRET
  ```
- **Network & Security:** `NODE_ENV=production`, `HOST=127.0.0.1`, `PORT=4000`, `CORS_ORIGIN=https://lichphongthuy.vn`, `TRUST_PROXY=1`, `APP_FRONTEND_URL=https://lichphongthuy.vn`.
- **PostgreSQL & Redis:** `DB_HOST=127.0.0.1`, `DB_USER=lpt_prod`, `DB_PASSWORD=<DB_PASSWORD>`, `DB_NAME=lichphongthuy_prod`, `QUEUE_DRIVER=bullmq`, `REDIS_ENABLED=true`, `REDIS_URL=redis://127.0.0.1:6379`.
- **AI Provider:** đặt `AI_PROVIDER=gemini` kèm `GEMINI_API_KEY=<KEY>` (hoặc dự phòng `AI_PROVIDER=openrouter` kèm `OPENROUTER_API_KEY=<KEY>`).
- **Email SMTP:** `MAIL_DRIVER=smtp`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM_ADDRESS=no-reply@lichphongthuy.vn`.
- **Lưu trữ Upload / Media:** mặc định `STORAGE_DRIVER=local` + `UPLOAD_DIR=/var/lib/lichphongthuy/uploads`. Nếu bật Cloudflare R2, đặt `STORAGE_DRIVER=r2` và điền đủ `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL=https://media.lichphongthuy.vn` (đồng bộ `NEXT_PUBLIC_MEDIA_BASE_URL` ở `apps/web/.env.production`).
- **Backup Cron:** đặt `BACKUP_CRON_ENABLED=false` vì backup sẽ chạy qua OS Crontab bằng `deploy/scripts/backup-db.sh` (tránh chạy trùng 2 tiến trình `pg_dump`).

### Các biến bắt buộc kiểm tra trong `apps/web/.env.production`
- `NEXT_PUBLIC_APP_URL="https://lichphongthuy.vn"`
- `NEXT_PUBLIC_API_BASE_URL="/api/v1"`
- `INTERNAL_API_ORIGIN="http://127.0.0.1:4000"`
- `NEXT_PUBLIC_ADS_ENABLED="false"` (chỉ đổi sang `"true"` + điền `NEXT_PUBLIC_ADSENSE_CLIENT_ID` và build lại sau khi Google AdSense duyệt site).

---

## 4. Cài dependencies, Migrate DB & Build Next.js

```bash
cd /var/www/lichphongthuy-fullstack

# 1. Cài sạch workspace dependencies
npm ci

# 2. Sinh Prisma Client & chạy migration production (tuyệt đối không dùng migrate dev)
export DATABASE_URL="$(NODE_ENV=production node -e 'const env = require("./apps/api/src/config/env.js"); process.stdout.write(env.db.connectionString);')"
npx prisma generate --schema=apps/api/prisma/schema.prisma
npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma

# 3. Build Next.js Production
NODE_ENV=production npm run build:web
```

---

## 5. Cấu hình Nginx Reverse Proxy & SSL Let's Encrypt

1. Trỏ bản ghi DNS `A` cho `lichphongthuy.vn` và `www.lichphongthuy.vn` về IP VPS.
2. Nạp file giới hạn tần suất / chống cào và cấu hình site:

```bash
sudo cp deploy/nginx/rate-limit.conf /etc/nginx/conf.d/rate-limit.conf
sudo cp deploy/nginx/lichphongthuy.vn.conf /etc/nginx/sites-available/lichphongthuy.vn.conf

# Cấp chứng chỉ SSL trước khi bật server block HTTPS (nếu chưa có /etc/letsencrypt/live/lichphongthuy.vn)
sudo certbot certonly --standalone -d lichphongthuy.vn -d www.lichphongthuy.vn

# Kích hoạt cấu hình site & kiểm tra cú pháp
sudo ln -sf /etc/nginx/sites-available/lichphongthuy.vn.conf /etc/nginx/sites-enabled/lichphongthuy.vn.conf
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# Kiểm tra gia hạn SSL tự động
sudo certbot renew --dry-run
```

> **Lưu ý kiến trúc Nginx:** Block `/api/v1/ai/` đã tắt `proxy_buffering`, `proxy_cache`, `gzip` kèm `X-Accel-Buffering "no"` và `proxy_read_timeout 300s` để AI streaming SSE trả từng chữ tức thì; `client_max_body_size 8m` khớp giới hạn upload ảnh mặt bằng 5MB của Express.

---

## 6. Khởi chạy PM2 & lịch Cron sao lưu PostgreSQL

```bash
cd /var/www/lichphongthuy-fullstack
mkdir -p logs/pm2

# Khởi chạy lpt-api (127.0.0.1:4000) & lpt-web (127.0.0.1:3000)
pm2 start deploy/pm2/ecosystem.config.cjs
pm2 save
pm2 startup   # Copy và chạy lệnh sudo do PM2 in ra để tự khởi động cùng VPS
pm2 status

# Cấp quyền chạy script triển khai & sao lưu
chmod +x deploy/scripts/deploy.sh deploy/scripts/backup-db.sh

# Kiểm tra chạy thử backup DB
./deploy/scripts/backup-db.sh
ls -lh /var/backups/lichphongthuy/
```

Cài đặt Cron sao lưu PostgreSQL tự động lúc **02:00 sáng hàng ngày** (xoay vòng 14 ngày):

```bash
crontab -e
```

Thêm dòng sau vào cuối crontab:

```cron
0 2 * * * /var/www/lichphongthuy-fullstack/deploy/scripts/backup-db.sh >> /var/www/lichphongthuy-fullstack/logs/pm2/backup-db.log 2>&1
```

> **Triển khai các bản cập nhật sau Go-Live:** chỉ cần đứng ở thư mục gốc dự án và chạy `./deploy/scripts/deploy.sh`.

---

## 7. 5 lệnh `curl` Smoke-Test xác nhận Go-Live

> **Lưu ý chống cào (`rate-limit.conf`):** Nginx chặn User-Agent mặc định `curl/*` bằng mã `403` trên toàn bộ site (trừ `/api/v1/health` được miễn trừ cho giám sát). Do đó, khi kiểm tra trang web/SEO từ terminal, truyền cờ `-A "Mozilla/5.0 (compatible; LptSmokeTest/1.0)"`.

```bash
# 1. Health API (kỳ vọng HTTP 200, JSON {"success":true,"data":{"status":"up","database":{"status":"up"},...}})
curl -sf https://lichphongthuy.vn/api/v1/health

# 2. SSR Trang chủ + Security Headers (kỳ vọng HTTP/2 200, có HSTS, X-Frame-Options: SAMEORIGIN, X-Content-Type-Options: nosniff, KHÔNG có X-Powered-By)
curl -sI -A "Mozilla/5.0 (compatible; LptSmokeTest/1.0)" https://lichphongthuy.vn/

# 3. Sitemap XML (kỳ vọng HTTP 200, danh sách URL https://lichphongthuy.vn/...)
curl -sf -A "Mozilla/5.0 (compatible; LptSmokeTest/1.0)" https://lichphongthuy.vn/sitemap.xml | head -n 25

# 4. Robots.txt (kỳ vọng chặn /ho-so, /api/, /dang-nhap... và trỏ Sitemap: https://lichphongthuy.vn/sitemap.xml)
curl -sf -A "Mozilla/5.0 (compatible; LptSmokeTest/1.0)" https://lichphongthuy.vn/robots.txt

# 5. Redirect 301/308 URL .html bản cũ + kiểm tra PWA/OG không 404 (kỳ vọng 308 -> /bat-trach, 200 cho manifest & opengraph-image)
curl -sI -A "Mozilla/5.0 (compatible; LptSmokeTest/1.0)" https://lichphongthuy.vn/battrach.html
curl -sI -A "Mozilla/5.0 (compatible; LptSmokeTest/1.0)" https://lichphongthuy.vn/manifest.webmanifest
curl -sI -A "Mozilla/5.0 (compatible; LptSmokeTest/1.0)" https://lichphongthuy.vn/opengraph-image
```
