import { BentoModal } from "@/components/bento/index.js";

export function KyMonGuideModal({ open = false, onClose }) {
  return (
    <BentoModal
      open={open}
      onClose={onClose}
      category="Chuẩn học thuật Thời Gia"
      title="Hướng dẫn đọc bàn Kỳ Môn Độn Giáp"
      maxWidth="66rem"
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
        <div className="km-guide-block">
          <h3>1. Trường phái Thời Gia Chuyển Bàn — Sách Bổ Pháp (拆补法)</h3>
          <p>
            Hệ thống tính trực tiếp kinh độ hoàng đạo Mặt Trời theo thuật toán thiên văn{" "}
            <strong>Jean Meeus (GMT+7)</strong> để xác định chính xác khoảnh khắc giao 24 Tiết Khí,
            Phù Đầu (Giáp/Kỷ) và Thượng – Trung – Hạ Nguyên mà không dùng bảng xấp xỉ cố định.
          </p>
        </div>

        <div className="km-guide-block">
          <h3>2. Quy ước Giờ Tý Muộn (23:00–23:59) &amp; Ký Khôn Nhị Cung</h3>
          <ul>
            <li>
              <strong>Giờ Tý muộn (23:00–23:59):</strong> Tự động bước sang Can Chi Ngày và Phù Đầu
              của ngày kế tiếp đúng chuẩn cổ pháp.
            </li>
            <li>
              <strong>Trung Cung 5 Ký Khôn 2:</strong> Sao Thiên Cầm và Thiên Can tại Trung Cung 5
              gửi sang đi cùng Thiên Nhuế (cung gốc Khôn 2), Trực Sử khi Tuần Thủ ở cung 5 lấy Tử
              Môn.
            </li>
          </ul>
        </div>

        <div className="km-guide-block">
          <h3>3. Bốn lớp thông tin trong mỗi ô Cửu Cung</h3>
          <p>
            Mỗi ô ngoại vi hội tụ <strong>Bát Thần</strong> (góc trên trái),{" "}
            <strong>Cửu Tinh</strong> (Thiên thời), <strong>Bát Môn</strong> (Nhân hòa — yếu tố quan
            trọng nhất khi chọn hướng hành sự) và cặp <strong>Thiên Bàn / Địa Bàn</strong> (100 cách
            Thập Can Khắc Ứng). Định hướng bàn luôn theo chuẩn phương Đông:{" "}
            <strong>Nam ở trên (Ly 9), Bắc ở dưới (Khảm 1)</strong>.
          </p>
        </div>
      </div>
    </BentoModal>
  );
}

export default KyMonGuideModal;
