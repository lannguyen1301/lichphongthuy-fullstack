import { BentoModal } from "@/components/bento/index.js";

export function PhiTinhGuideModal({ open = false, onClose }) {
  return (
    <BentoModal
      open={open}
      onClose={onClose}
      category="Cẩm nang nhanh • Vận 9"
      title="Cách đọc & ứng dụng Huyền Không Phi Tinh"
      maxWidth="62rem"
    >
      <div className="pt-guide-content">
        <div className="pt-guide-block">
          <h4>1. Quy ước phương vị trên Tinh Bàn 3×3</h4>
          <p>
            Theo bản đồ phong thủy cổ điển phương Đông, <strong>phía trên là Chính Nam (Ly)</strong>
            , <strong>phía dưới là Chính Bắc (Khảm)</strong>, bên trái là Chính Đông và bên phải là
            Chính Tây. Đứng từ tâm nhà nhìn ra từng góc phòng để đối chiếu tương ứng.
          </p>
        </div>

        <div className="pt-guide-block">
          <h4>2. Quy tắc đổi Năm, Tháng, Độn (Thuận / Nghịch) &amp; Trạch Bàn 24 Sơn</h4>
          <p>
            Niên Tinh đổi đúng thời điểm <strong>Lập Xuân</strong> (không phải Mùng 1 Tết); Nguyệt
            Tinh đổi theo <strong>12 Tiết lệnh</strong> (Lập Xuân, Kinh Trập, Thanh Minh...). Nhật
            Tinh và Thời Tinh đổi chiều bay Thuận (Dương Độn) và Nghịch (Âm Độn) quanh mốc{" "}
            <strong>Đông Chí</strong> và <strong>Hạ Chí</strong>. Với{" "}
            <strong>Tinh Bàn Nhà Ở</strong>, hệ thống tự lập Vận – Sơn – Hướng theo đúng phép{" "}
            <strong>Hạ Quái</strong> (chính hướng) và <strong>Thế Quái</strong> (kiêm hướng lệch
            trên 3°).
          </p>
        </div>

        <div className="pt-guide-block">
          <h4>3. Mẹo dùng nhanh trong Vận 9 (2024 – 2043)</h4>
          <ul>
            <li>
              <strong>Cát tinh ưu tiên (9, 1, 8, 4, 6):</strong> Đặc biệt là{" "}
              <strong>Cửu Tử (9)</strong> đương vận và <strong>Nhất Bạch (1)</strong> tiến khí —
              nên dùng làm nơi ngồi làm việc, tiếp khách, học tập và giữ sáng sủa, thông thoáng.
            </li>
            <li>
              <strong>Hung tinh cần giữ tĩnh (5, 2, 3, 7):</strong> Đặc biệt là{" "}
              <strong>Ngũ Hoàng (5)</strong> và <strong>Nhị Hắc (2)</strong> — tránh khoan đục sửa
              chữa lớn và ưu tiên hóa giải bằng Ngũ Hành tương sinh (Kim tiết Thổ, Hỏa tiết Mộc,
              Thủy tiết Kim).
            </li>
          </ul>
        </div>

        <div className="pt-guide-block">
          <h4>4. Huy hiệu Đại Cát Kép (Phi Tinh + Cung Phi Bát Trạch)</h4>
          <p>
            Khi bạn chọn Hồ sơ Bản mệnh hoặc nhập nhanh ngày sinh ở thanh cá nhân hóa, hệ thống tự
            tính <strong>Cung Phi Bát Trạch</strong> và đánh dấu các ô vừa thuộc 4 hướng tốt của
            mệnh chủ (Sinh Khí, Thiên Y, Diên Niên, Phục Vị), vừa đón sao Cát Vận 9 chiếu tới.
          </p>
        </div>
      </div>
    </BentoModal>
  );
}

export default PhiTinhGuideModal;
