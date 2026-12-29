# Hướng dẫn Vận hành & Deploy Production — All-in-one VPS Ubuntu 24.04 LTS

Tài liệu triển khai thực tế hệ thống **Lịch Phong Thủy v2** (`lichphongthuy.vn`) theo mô hình **All-in-one VPS** (Ubuntu 24.04 LTS + Nginx + Certbot SSL + PM2 + Node.js 22 + PostgreSQL 18 + Redis).

---

## 0. Kiến trúc cổng & Luồng mạng trên VPS

```text
Internet (80/443)
   │
   ▼  [UFW Firewall: Chỉ mở 22, 80, 443]
Nginx Reverse Proxy (TLS 1.2/1.3 Let's Encrypt, Gzip, HSTS, Anti-Crawl & Hotlink Guard)
   ├── /api/v1/ai/*   ──(SSE: buffering off, gzip off, timeout 300s)──► 127.0.0.1:4000 (PM2: lpt-api)
   ├── /api/v1/*      ──(REST API + client_max_body_size 8m)──────────► 127.0.0.1:4000 (PM2: lpt-api)
   ├── /uploads/*     ──(Express Guard + lpt_media 25r/s + Hotlink)───► 127.0.0.1:4000 (PM2: lpt-api)
   ├── /images/*      ──(Public Artwork + lpt_media 25r/s + Hotlink)──► 127.0.0.1:3000 (PM2: lpt-web)
   ├── /_next/static/* ─(Cache immutable 365d)────────────────────────► 127.0.0.1:3000 (PM2: lpt-web)
   └── /*             ──(Next.js 15 SSR/SSG + lpt_ssr 15r/s)──────────► 127.0.0.1:3000 (PM2: lpt-web)
                                                                              │
              ┌───────────────────────────────────────────────────────────────┘
              ▼
   Nội bộ Loopback (127.0.0.1): PostgreSQL 18 (:5432) + Redis (:6379)
```

> **Điều kiện tiên quyết:** Trỏ DNS bản ghi `A` (và `AAAA` nếu dùng IPv6) của `lichphongthuy.vn` và `www.lichphongthuy.vn` về IP VPS (tắt proxy đám mây nếu dùng Cloudflare lần đầu để Certbot xác thực, hoặc giữ DNS-only).

---

## 1. Chuẩn hóa Hệ thống, Timezone & Tường lửa UFW

Chạy với user có quyền `sudo` (khuyến nghị không vận hành PM2 bằng `root`, ví dụ dùng user `ubuntu` hoặc `deploy`):

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git ca-certificates gnupg lsb-release ufw build-essential

# Cố định múi giờ GMT+7 cho Cronjob & Lịch Âm/Tiết Khí
sudo timedatectl set-timezone Asia/Ho_Chi_Minh

# Mở đúng 3 cổng 22 (SSH), 80 (HTTP), 443 (HTTPS) — đóng toàn bộ 3000, 4000, 5432, 6379 với bên ngoài
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable
sudo ufw status verbose
```

---

## 2. Cài đặt Node.js 22, PostgreSQL 18, Redis, Nginx, PM2 & Certbot

```bash
# 2.1. Node.js 22 LTS + PM2
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v && npm -v
sudo npm install -g pm2

# 2.2. PostgreSQL 18 (từ kho chính thức PGDG cho Ubuntu 24.04 Noble)
sudo apt install -y postgresql-common
sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
sudo apt install -y postgresql-18 postgresql-client-18
sudo systemctl enable --now postgresql
pg_dump --version

# 2.3. Redis Server (chỉ lắng nghe loopback 127.0.0.1)
sudo apt install -y redis-server
sudo sed -i 's/^supervised .*/supervised systemd/' /etc/redis/redis.conf
sudo systemctl enable --now redis-server
redis-cli ping

# 2.4. Nginx & Certbot Let's Encrypt
sudo apt install -y nginx certbot python3-certbot-nginx
sudo systemctl enable --now nginx
```

---

## 3. Khởi tạo Database & User PostgreSQL 18

```bash
# Sinh mật khẩu DB ngẫu nhiên (lưu lại để điền vào apps/api/.env)
openssl rand -base64 24

sudo -u postgres psql <<'SQL'
CREATE ROLE lpt_prod WITH LOGIN PASSWORD 'THAY_MAT_KHAU_DB_MANH_TAI_DAY';
CREATE DATABASE lichphongthuy_prod OWNER lpt_prod ENCODING 'UTF8';
GRANT ALL PRIVILEGES ON DATABASE lichphongthuy_prod TO lpt_prod;
\c lichphongthuy_prod
GRANT ALL ON SCHEMA public TO lpt_prod;
SQL

# Kiểm tra kết nối TCP loopback
PGPASSWORD='THAY_MAT_KHAU_DB_MANH_TAI_DAY' psql -h 127.0.0.1 -U lpt_prod -d lichphongthuy_prod -c "SELECT version();"
```

---

## 4. Chuẩn bị Mã nguồn, Thư mục Bền vững & File `.env`

```bash
# Tạo thư mục mã nguồn, thư mục upload ảnh và thư mục backup tách rời Git
sudo mkdir -p /var/www/lichphongthuy /var/lib/lichphongthuy/uploads /var/backups/lichphongthuy
sudo chown -R "$USER:$USER" /var/www/lichphongthuy /var/lib/lichphongthuy /var/backups/lichphongthuy
chmod 750 /var/lib/lichphongthuy/uploads
chmod 700 /var/backups/lichphongthuy

# Clone repository vào /var/www/lichphongthuy
git clone https://github.com/<org-or-user>/lichphongthuy-fullstack.git /var/www/lichphongthuy
cd /var/www/lichphongthuy

# Sao chép mẫu biến môi trường Production & khóa quyền đọc 600
cp deploy/env/api.env.production.example apps/api/.env
cp deploy/env/web.env.production.example apps/web/.env.production
chmod 600 apps/api/.env apps/web/.env.production

# Sinh 2 khóa JWT_ACCESS_SECRET và JWT_REFRESH_SECRET độc lập (64 ký tự hex mỗi khóa)
echo "JWT_ACCESS_SECRET=$(openssl rand -hex 32)"
echo "JWT_REFRESH_SECRET=$(openssl rand -hex 32)"

# Mở trình soạn thảo điền DB_PASSWORD, 2 khóa JWT, SMTP_PASS và GEMINI_API_KEY
nano apps/api/.env
nano apps/web/.env.production
```

---

## 5. Cài Dependencies, Chạy Migrate, Build Web & Khởi chạy PM2

```bash
cd /var/www/lichphongthuy
chmod +x deploy/scripts/deploy.sh deploy/scripts/backup-db.sh
mkdir -p logs/pm2

# Cài đặt packages toàn monorepo
npm ci

# Nạp cấu hình Production, generate Prisma Client & áp dụng migration
export DATABASE_URL="$(NODE_ENV=production node -e 'const env = require("./apps/api/src/config/env.js"); process.stdout.write(env.db.connectionString);')"
npx prisma generate --schema=apps/api/prisma/schema.prisma
npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma
unset DATABASE_URL

# Build Next.js App Router Production
NODE_ENV=production npm run build:web

# Khởi chạy PM2 (lpt-api @ 127.0.0.1:4000 & lpt-web @ 127.0.0.1:3000)
pm2 start deploy/pm2/ecosystem.config.cjs
pm2 save

# Đăng ký PM2 tự khởi động cùng systemd khi reboot VPS (chạy dòng lệnh sudo mà PM2 in ra)
pm2 startup systemd -u "$USER" --hp "$HOME"

# Xác nhận chỉ lắng nghe 127.0.0.1 và phản hồi tốt
ss -tlnp | grep -E '3000|4000|5432|6379'
curl -sf http://127.0.0.1:4000/api/v1/health && echo ""
curl -sI http://127.0.0.1:3000/ | head -n 5
```

---

## 6. Kích hoạt SSL Let's Encrypt & Cấu hình Nginx Reverse Proxy

Xin chứng chỉ bằng Webroot `/var/www/html` (đang được Nginx mặc định phục vụ ở cổng 80) trước khi bật cấu hình SSL để `nginx -t` hợp lệ ngay từ lần đầu:

```bash
# 6.1. Xin chứng chỉ SSL cho cả non-www và www + gắn hook tự reload Nginx khi gia hạn
sudo certbot certonly --webroot \
  -w /var/www/html \
  -d lichphongthuy.vn -d www.lichphongthuy.vn \
  --email admin@lichphongthuy.vn \
  --agree-tos --no-eff-email \
  --deploy-hook "systemctl reload nginx"

# 6.2. Nạp cấu hình Chống Crawl / Rate Limit (http {}) & Reverse Proxy chuẩn của dự án
# QUAN TRỌNG: Phải chép rate-limit.conf vào /etc/nginx/conf.d/ trước để khai báo $is_bad_scraper, lpt_ssr, lpt_media, lpt_conn
sudo cp /var/www/lichphongthuy/deploy/nginx/rate-limit.conf /etc/nginx/conf.d/rate-limit.conf
sudo cp /var/www/lichphongthuy/deploy/nginx/lichphongthuy.vn.conf /etc/nginx/sites-available/lichphongthuy.vn.conf
sudo ln -sfn /etc/nginx/sites-available/lichphongthuy.vn.conf /etc/nginx/sites-enabled/lichphongthuy.vn.conf
sudo rm -f /etc/nginx/sites-enabled/default

# 6.3. Kiểm tra cú pháp Nginx, reload và diễn tập gia hạn SSL tự động
sudo nginx -t
sudo systemctl reload nginx
sudo certbot renew --dry-run
```

---

## 7. Cài Cronjob Sao lưu PostgreSQL 18 Tự động (Giữ 14 ngày)

```bash
# 7.1. Chạy thử thủ công để xác nhận tạo file .sql.gz thành công
/var/www/lichphongthuy/deploy/scripts/backup-db.sh
ls -lh /var/backups/lichphongthuy/

# 7.2. Đăng ký Crontab chạy lúc 02:15 sáng hàng ngày (GMT+7)
(crontab -l 2>/dev/null | grep -v 'backup-db.sh'; echo '15 2 * * * /var/www/lichphongthuy/deploy/scripts/backup-db.sh >> /var/www/lichphongthuy/logs/backup-db.log 2>&1') | crontab -
crontab -l
```

**Lệnh khôi phục (Restore) khi cần diễn tập hoặc sự cố:**

```bash
gunzip -c /var/backups/lichphongthuy/lichphongthuy_prod_YYYYMMDD_HHMMSS.sql.gz \
  | PGPASSWORD='THAY_MAT_KHAU_DB_MANH_TAI_DAY' psql -h 127.0.0.1 -U lpt_prod -d lichphongthuy_prod
```

---

## 8. Quy trình Cập nhật Phiên bản Mới (Zero-Downtime Reload)

Mỗi lần phát hành bản cập nhật mới lên nhánh chính, chỉ cần SSH vào VPS và chạy:

```bash
cd /var/www/lichphongthuy
DEPLOY_BRANCH=main ./deploy/scripts/deploy.sh
```

---

## 9. Bảo vệ Biên Cloudflare Proxy, Bot Fight Mode & Cloudflare R2 Custom Domain (10GB Free)

### 9.1. Bật Cloudflare Proxy (Đám mây cam) + Bot Fight Mode

Sau khi Certbot đã cấp chứng chỉ SSL Let's Encrypt thành công ở **Mục 6.1**:

1. **DNS:** Trong Cloudflare Dashboard -> **DNS -> Records**, bật biểu tượng **Proxied (Đám mây cam)** cho `lichphongthuy.vn` và `www`.
2. **SSL/TLS:** Vào **SSL/TLS -> Overview**, chọn chế độ **Full (Strict)** để mã hóa đầu-cuối từ Cloudflare về chứng chỉ Let's Encrypt trên VPS.
3. **Bot Fight Mode:** Vào **Security -> Bots**, bật **Bot Fight Mode** (gói Free). Cloudflare sẽ tự động chặn bot cào dữ liệu tự động nhưng vẫn cho phép **Verified Bots** (`Googlebot`, `Bingbot`, crawler MXH).
4. **Khôi phục IP Client thật sau Cloudflare (Khuyến nghị khi bật Đám mây cam):** Tạo thêm `/etc/nginx/conf.d/cloudflare-realip.conf` khai báo `real_ip_header CF-Connecting-IP;` kèm danh sách dải IP chính thức của Cloudflare (`https://www.cloudflare.com/ips-v4` và `ips-v6`) với `set_real_ip_from`, giúp `limit_req_zone` (`lpt_ssr`, `lpt_media`) giới hạn chính xác theo IP người dùng thật thay vì IP biên Cloudflare.

### 9.2. Trỏ Cloudflare R2 Custom Domain (`media.lichphongthuy.vn` — 10GB miễn phí, 0đ Egress)

Kiến trúc dự án mặc định chạy `STORAGE_DRIVER=local` và `NEXT_PUBLIC_MEDIA_BASE_URL=""` trên ổ cứng VPS. Khi kho ảnh Lịch sử (`public/images/history/`) hoặc ảnh người dùng tải lên tăng lớn, kích hoạt Cloudflare R2 (miễn phí **10GB lưu trữ/tháng**, **1 triệu Class A + 10 triệu Class B operations/tháng**, **0đ băng thông Egress**) theo 4 bước:

1. **Tạo Bucket & Gắn Custom Domain:**
   - Vào Cloudflare Dashboard -> **R2 Object Storage -> Create bucket** -> đặt tên `lichphongthuy-media` (Location Hint: **Asia-Pacific / APAC**).
   - Mở bucket `lichphongthuy-media` -> tab **Settings -> Public Access -> Custom Domains -> Connect Domain** -> nhập `media.lichphongthuy.vn`. Cloudflare tự động tạo bản ghi DNS proxied và cấp SSL miễn phí.
   - Cấu hình **CORS Policy** trên bucket chỉ cho phép `AllowedOrigins: ["https://lichphongthuy.vn"]` với `AllowedMethods: ["GET", "HEAD"]` để `<ProtectedArtwork mode="canvas" />` vẽ mảnh ảnh không bị lỗi taint canvas, đồng thời chặn website lạ fetch chéo.
   - (Tùy chọn) Trong **Security -> WAF -> Custom rules**, tạo rule chặn Hotlink cho `http.host eq "media.lichphongthuy.vn"` khi `http.referer` khác rỗng và không thuộc `lichphongthuy.vn`, `google.com`, `google.com.vn`, `bing.com`, `facebook.com`, `zalo.me`.

2. **Tạo R2 API Token (S3-compatible):**
   - Vào **R2 -> Manage R2 API Tokens -> Create API Token** -> chọn quyền **Object Read & Write**, giới hạn phạm vi đúng bucket `lichphongthuy-media`.
   - Lưu lại `Account ID`, `Access Key ID` và `Secret Access Key`.

3. **Đồng bộ kho ảnh tĩnh hiện có lên R2 (nếu chuyển cả ảnh Lịch sử sang CDN):**
   - Đẩy thư mục `apps/web/public/images/history/` lên R2 giữ nguyên prefix `images/history/...` và thư mục `/var/lib/lichphongthuy/uploads/` lên prefix `uploads/...` (qua `rclone` hoặc `wrangler r2 object put`).

4. **Kích hoạt biến môi trường trên VPS (Không cần cài AWS SDK — Backend dùng sẵn AWS SigV4 bằng `node:crypto`):**

   Trong `apps/api/.env`:
   ```dotenv
   STORAGE_DRIVER=r2
   R2_ACCOUNT_ID=<cloudflare_account_id>
   R2_ACCESS_KEY_ID=<r2_access_key_id>
   R2_SECRET_ACCESS_KEY=<r2_secret_access_key>
   R2_BUCKET_NAME=lichphongthuy-media
   R2_PUBLIC_URL=https://media.lichphongthuy.vn
   ```

   Trong `apps/web/.env.production`:
   ```dotenv
   NEXT_PUBLIC_MEDIA_BASE_URL="https://media.lichphongthuy.vn"
   ```

   Build lại bundle Frontend và reload PM2:
   ```bash
   cd /var/www/lichphongthuy
   NODE_ENV=production npm run build:web
   pm2 reload lpt-api lpt-web --update-env
   ```

---

## 10. Bảng Checklist Smoke Test Sau Khi Lên Sóng (05/01/2027)

Chỉ đánh dấu `[x]` Mục 6.2 trong `ROADMAP-FULLSTACK.md` sau khi toàn bộ các mục dưới đây đạt **PASS**:

| # | Hạng mục kiểm tra | Lệnh / Thao tác xác minh | Kỳ vọng đạt (PASS) | TT |
|---|---|---|---|---|
| 1 | **Redirect HTTP & `www`** | `curl -sI http://lichphongthuy.vn` & `curl -sI https://www.lichphongthuy.vn` | Trả về `301 Moved Permanently` về đúng `https://lichphongthuy.vn/...` | [ ] |
| 2 | **Chứng chỉ SSL & Security Headers** | `curl -sI -A "Mozilla/5.0" https://lichphongthuy.vn` | TLS 1.2/1.3 hợp lệ, có `Strict-Transport-Security`, `X-Frame-Options`, `X-Content-Type-Options` (không bị nhân đôi header) | [ ] |
| 3 | **Cô lập cổng nội bộ** | `ss -tlnp` & quét từ máy ngoài vào `:3000`, `:4000`, `:5432`, `:6379` | Các cổng nội bộ chỉ bind `127.0.0.1` và bị UFW chặn hoàn toàn từ Internet | [ ] |
| 4 | **API Health & DB/Redis** | `curl -s https://lichphongthuy.vn/api/v1/health` | HTTP `200`, JSON báo kết nối PostgreSQL 18 và Redis sẵn sàng | [ ] |
| 5 | **SSR / SEO & Sitemap** | Mở View Source `/`, `/kinh-dich`, `/van-khan`, `/phong-thuy-sim`, `/ky-mon`, `/sitemap.xml`, `/robots.txt` | HTML có đầy đủ thẻ `<title>`, Meta Description, OpenGraph động, JSON-LD, không hiện khung Ads trống (`NEXT_PUBLIC_ADS_ENABLED=false`) | [ ] |
| 6 | **Trust Proxy & Rate Limit IP thật** | Gọi lặp endpoint `/api/v1/auth/login` sai mật khẩu từ 1 mạng ngoài | Rate Limit chặn đúng IP client thật (không chặn nhầm `127.0.0.1` cho mọi người dùng khác) | [ ] |
| 7 | **Auth, Refresh Token & SMTP Queue** | Đăng ký tài khoản thật -> nhận email xác thực -> đăng nhập -> F5 giữ phiên -> đăng xuất | BullMQ gửi mail qua SMTP thành công, link trong mail trỏ đúng `https://lichphongthuy.vn/...`, Refresh Token xoay vòng chuẩn | [ ] |
| 8 | **Engine Huyền học & Cache** | Tra cứu Lịch Ngày, Bát Tự, SIM, Kỳ Môn, Phi Tinh 2 lần liên tiếp | Kết quả chuẩn 100% theo `shared-engines`, lần gọi thứ 2 phản hồi nhanh từ Redis Cache | [ ] |
| 9 | **AI Drawer Streaming (SSE)** | Bấm "Hỏi AI luận sâu" trên kết quả SIM / Kỳ Môn / Bát Tự | Chữ chạy mượt từng cụm từ theo thời gian thực (không bị Nginx gom cục chờ xong mới đổ ra), nút Dừng hoạt động ngay | [ ] |
| 10 | **Upload Ảnh & Giới hạn Body** | Upload avatar hợp lệ (<2MB), mặt bằng (<5MB), thử file giả đuôi `.png` và file 6MB / 10MB | Ảnh thật hiển thị qua `/uploads/...`; file giả bị chặn Magic Bytes; file 6MB trả JSON `413 FILE_TOO_LARGE`; file 10MB bị Nginx chặn `413` | [ ] |
| 11 | **PM2 Reboot & Cron Backup** | `sudo reboot` VPS + kiểm tra `/var/backups/lichphongthuy/` sáng hôm sau | Sau reboot `lpt-api` & `lpt-web` tự sống dậy (`pm2 ls` = `online`), có bản backup `.sql.gz` mới nguyên vẹn | [ ] |
| 12 | **Anti-Crawl, Rate Limit & Hotlink** | `curl -sI https://lichphongthuy.vn` (UA `curl`), `curl -sI -A "Googlebot/2.1" https://lichphongthuy.vn`, `curl -sI -A "Mozilla/5.0" -e "https://evil-site.com/" https://lichphongthuy.vn/images/history/fallback-thuy-mac.svg` | UA `curl`/`Wget`/`HTTrack` bị chặn `403` (trừ `/api/v1/health` vẫn `200`); `Googlebot`/`Zalo` trả `200`; trang lạ nhúng ảnh bị chặn `403` | [ ] |
