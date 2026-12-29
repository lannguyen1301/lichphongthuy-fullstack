# Khung dữ liệu & Tư liệu ảnh "Ngày này năm xưa"

Thư mục này tách riêng **100% dữ liệu lịch sử (JSON)** khỏi mã nguồn giao diện (`OnThisDaySection.jsx` & `historicalDay.js`). Khi bộ dữ liệu hoàn chỉnh từ dự án nháp sẵn sàng, chỉ cần **chép đè JSON + thư mục ảnh** và chạy lệnh kiểm toán tự động là hệ thống vận hành ngay mà không cần sửa code.

---

## 1. Cấu trúc thư mục cố định

### Dữ liệu JSON (`apps/web/src/data/history/`)
- `figures.json`: Danh mục chuẩn nhân vật lịch sử dùng chung toàn năm (hỗ trợ gốc dạng `{ "figures": [...] }` hoặc mảng `[...]`).
- `months/month-01.json` .. `months/month-12.json`: Dữ liệu theo từng tháng Dương lịch (`MM` gồm 2 chữ số `01..12`), gom các ngày theo khóa `MM-DD` (ví dụ `"01-01"`, `"01-05"`).
  - Các tháng chưa chép sang (`month-02.json`..`month-12.json`) được `historicalDay.js` tự động xử lý về trạng thái fallback văn hóa an toàn (không bao giờ gây lỗi build hay runtime).

### Thư mục ảnh tĩnh chuẩn Linux (`apps/web/public/images/history/`)
- `calendar-covers/`: Ảnh bìa 16:9 đại diện cho nhân vật hoặc ngày trên lịch.
  - Quy ước đặt tên: `calendar-covers/ten-nhan-vat-dd-mm-yyyy.webp` (ví dụ: `calendar-covers/nguyen-chi-thanh-01-01-1914.webp`).
- `figures/`: Ảnh tư liệu / slide chi tiết của nhân vật.
  - Quy ước đặt tên: `figures/ten-nhan-vat-noi-dung.webp` (ví dụ: `figures/nguyen-chi-thanh-chan-dung.webp`).
- `events/`: Ảnh tư liệu sự kiện lịch sử.
  - Quy ước đặt tên: `events/ten-su-kien-noi-dung.webp` (ví dụ: `events/quang-truong-ba-dinh-01-01-1955.webp`).
- `fallback-thuy-mac.svg`: Ảnh bìa thủy mặc 16:9 dự phòng mặc định (`< 10KB`), tự động kích hoạt khi ảnh `.webp` chưa chép sang hoặc sai đường dẫn (chặn tuyệt đối lỗi 404).

---

## 2. Quy tắc đặt tên tệp ảnh bắt buộc (Chuẩn Linux VPS)

1. **100% lowercase ASCII không dấu, nối bằng dấu gạch ngang (`kebab-case`)**:
   - Biểu thức kiểm tra: `^[a-z0-9-]+\.(webp|svg|png|jpe?g)$`
   - **KHÔNG** dùng chữ hoa (`Nguyen-Chi-Thanh.webp`), khoảng trắng, gạch dưới (`_`) hoặc tiếng Việt có dấu.
2. **Khớp chính xác hoa–thường trên ổ cứng**:
   - Windows không phân biệt hoa–thường nhưng Linux VPS phân biệt tuyệt đối (`file.webp` khác `File.webp`).
   - Mọi đường dẫn khai báo trong `cover` và `slides` viết tương đối tính từ `public/images/history/` (ví dụ `"calendar-covers/nguyen-chi-thanh-01-01-1914.webp"`).

---

## 3. Schema chuẩn khi chép đè

### `figures.json`
```json
{
  "version": "1.0.0",
  "figures": [
    {
      "id": "nguyen-chi-thanh",
      "slug": "nguyen-chi-thanh",
      "ten": "Đại tướng Nguyễn Chí Thanh",
      "ngay_sinh": "01/01",
      "nam_sinh": 1914,
      "ngay_mat": "06/07",
      "nam_mat": 1967,
      "cover": "calendar-covers/nguyen-chi-thanh-01-01-1914.webp",
      "slides": ["figures/nguyen-chi-thanh-chan-dung.webp"],
      "mo_ta": "Tóm tắt tiểu sử trung lập, cô đọng...",
      "nguon": "Bảo tàng Lịch sử Quân sự Việt Nam"
    }
  ]
}
```
> Các trường `ngay_sinh`, `nam_sinh`, `ngay_mat`, `nam_mat` nếu chưa rõ có thể để `"Không có"` hoặc `""` — `historicalDay.js` sẽ tự động ẩn phần giá trị trống khi hiển thị.

### `months/month-MM.json`
```json
{
  "month": "01",
  "days": {
    "01-01": {
      "dateKey": "01-01",
      "title": "Tiêu đề tổng quan trong ngày",
      "summary": "Mô tả khái quát...",
      "cover": "calendar-covers/nguyen-chi-thanh-01-01-1914.webp",
      "figureIds": ["nguyen-chi-thanh"],
      "events": [
        {
          "id": "le-duyet-binh-ba-dinh-01-01-1955",
          "year": 1955,
          "title": "Tên sự kiện lịch sử",
          "summary": "Nội dung sự kiện...",
          "category": "Lịch sử Việt Nam",
          "cover": "events/le-duyet-binh-ba-dinh-1955.webp",
          "slides": [],
          "nguon": "Bảo tàng Lịch sử Quốc gia"
        }
      ],
      "nguon": "Bảo tàng Lịch sử Quốc gia"
    }
  }
}
```

---

## 4. Quy trình 2 bước sau mỗi lần chép đè từ bản nháp

```bash
npm run audit:history
npm run build:web
```
- `npm run audit:history` sẽ kiểm tra toàn bộ cú pháp JSON, chống trùng `id`/`slug`, đối chiếu khóa ngoại nhân vật giữa `month-XX.json` và `figures.json`, đồng thời quét `readdirSync` phân biệt hoa–thường cho từng file ảnh trước khi đẩy lên VPS Linux.
