import { BentoModal } from "@/components/bento/index.js";

export function SimGuideModal({ open = false, onClose }) {
  return (
    <BentoModal
      open={open}
      onClose={onClose}
      category="Cẩm nang học thuật • Thang 100 điểm"
      title="Phương pháp chấm điểm Phong Thủy SIM 4 tầng"
      maxWidth="66rem"
    >
      <div className="sim-guide-stack">
        <div className="sim-guide-block">
          <h3>1. Tầng Bát Cực Linh Số (40 điểm)</h3>
          <p>
            Bỏ qua số <strong>0</strong> đầu tiên, tách từng cặp chữ số liền kề theo 8 trường năng
            lượng Du Niên: <strong>4 Cát tinh</strong> (Thiên Y, Sinh Khí, Diên Niên, Phục Vị) và{" "}
            <strong>4 Hung tinh</strong> (Tuyệt Mệnh, Ngũ Quỷ, Lục Sát, Họa Hại). Trọng số tập trung{" "}
            <strong>60% vào 4–5 số cuối</strong> cùng 24 quy tắc <strong>Chế Hóa</strong>.
          </p>
          <ul>
            <li>
              <strong>Số 5 kẹp giữa (VD: 153):</strong> Khuếch đại và bộc lộ rõ cặp năng lượng (13).
            </li>
            <li>
              <strong>Số 0 kẹp giữa / đuôi 0:</strong> Làm ẩn tàng hoặc tụt khí cặp chốt cuối.
            </li>
          </ul>
        </div>

        <div className="sim-guide-block">
          <h3>2. Tầng Ngũ Hành (Lạc Thư / Hà Đồ), Dụng Thần &amp; Âm Dương (30 điểm)</h3>
          <p>
            Mặc định quy đổi theo <strong>Hậu Thiên Lạc Thư</strong> (0–1 Thủy, 2–5–8 Thổ, 3–4 Mộc,
            6–7 Kim, 9 Hỏa) để đồng bộ với Phi Tinh &amp; Kỳ Môn, đồng thời cho phép chuyển nhanh
            sang <strong>Hà Đồ</strong>. Đối chiếu trực tiếp với{" "}
            <strong>Dụng Thần – Hỷ Thần – Kỵ Thần Bát Tự</strong>.
          </p>
        </div>

        <div className="sim-guide-block">
          <h3>3. Tầng Quẻ Kinh Dịch Mai Hoa (20 điểm)</h3>
          <p>
            Lập đủ 3 lớp: <strong>Quẻ Chủ</strong> (nền tảng), <strong>Quẻ Hỗ</strong> (nội hàm quá
            trình từ hào 2–5) và <strong>Quẻ Biến</strong> (xu hướng dài hạn theo Hào Động).
          </p>
        </div>

        <div className="sim-guide-block">
          <h3>4. Vận 9, 80 Linh Động Số &amp; Hóa giải thực dụng</h3>
          <p>
            Ưu tiên khí Vận 9 (2024–2043), Tổng Nút và 80 Linh Động Số. Thay vì dọa đổi SIM, hệ
            thống hiển thị riêng <strong>3 trường phái</strong> và đề xuất{" "}
            <strong>4 giải pháp trực tiếp trên điện thoại</strong> (ốp lưng, hình nền, vị trí đặt
            bàn/đầu giường, mật khẩu &amp; SIM 2) theo ngành nghề.
          </p>
        </div>

        <div className="sim-guide-foot">
          <button type="button" className="sim-btn sim-btn--primary" onClick={onClose}>
            Đã hiểu
          </button>
        </div>
      </div>
    </BentoModal>
  );
}

export default SimGuideModal;
