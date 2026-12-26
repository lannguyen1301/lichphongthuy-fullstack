import { BentoModal } from "@/components/bento/index.js";

export function SimGuideModal({ open = false, onClose }) {
  return (
    <BentoModal
      open={open}
      onClose={onClose}
      category="Phương pháp luận Deterministic"
      title="Thang chấm điểm Phong Thủy SIM 4 Tầng"
      maxWidth="66rem"
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
        <div className="sim-guide-block">
          <h3>1. Tầng Bát Cực Linh Số (40 điểm — Vùng đuôi chiếm 60%)</h3>
          <p>
            Phân tách dãy số sau chữ số 0 đầu tiên thành các cặp từ trường trượt giữa 4 Cát tinh
            (<strong>Thiên Y, Sinh Khí, Diên Niên, Phục Vị</strong>) và 4 Hung tinh (
            <strong>Tuyệt Mệnh, Ngũ Quỷ, Lục Sát, Họa Hại</strong>). Xử lý đầy đủ quy tắc kẹp số{" "}
            <strong>0</strong> (ẩn tàng/tụt khí), số <strong>5</strong> (khuếch đại) và{" "}
            <strong>24 tổ hợp Chế Hóa</strong> (ví dụ Thiên Y chế Tuyệt Mệnh, Sinh Khí + Thiên Y +
            Diên Niên hóa giải Ngũ Quỷ).
          </p>
        </div>

        <div className="sim-guide-block">
          <h3>2. Tầng Ngũ Hành Lạc Thư / Hà Đồ &amp; Dụng Thần Bát Tự (30 điểm)</h3>
          <p>
            Mặc định áp dụng <strong>Hậu Thiên Lạc Thư</strong> (<code>0–1 Thủy, 2–5–8 Thổ, 3–4 Mộc,
            6–7 Kim, 9 Hỏa</code>) đồng bộ cùng Huyền Không Phi Tinh và Kỳ Môn Độn Giáp; cho phép
            chuyển sang <strong>Tiên Thiên Hà Đồ</strong> để đối chiếu học thuật. Khi có ngày giờ
            sinh, hệ thống đối chiếu trực tiếp với <strong>Dụng Thần / Hỷ Thần / Kỵ Thần</strong> từ
            Tứ Trụ Bát Tự.
          </p>
        </div>

        <div className="sim-guide-block">
          <h3>3. Tầng Quẻ Kinh Dịch Mai Hoa &amp; 80 Linh Động Số (20đ + 10đ)</h3>
          <ul>
            <li>
              <strong>Kinh Dịch Mai Hoa (20đ):</strong> Chia đôi dãy số lập Thượng Quái, Hạ Quái và
              Hào Động để luận trọn bộ 3 giai đoạn: <strong>Quẻ Chủ</strong> (10đ) –{" "}
              <strong>Quẻ Hỗ</strong> (4đ) – <strong>Quẻ Biến</strong> (6đ).
            </li>
            <li>
              <strong>Vận 9 &amp; 80 Linh Động Số (10đ):</strong> Xét khí Cửu Tử Đương Vận (số 9)
              &amp; Nhất Bạch Sinh Khí (số 1) giai đoạn 2024–2043, Tổng nút và Số lý 4 số cuối chia
              80.
            </li>
          </ul>
        </div>

        <div className="sim-guide-block">
          <h3>4. Nguyên tắc Trung lập &amp; Thực dụng</h3>
          <p>
            Số điện thoại là vật phẩm đồng hành hỗ trợ giao tiếp, <strong>không quyết định thay</strong>{" "}
            năng lực và uy tín cá nhân. Ngay cả khi số đang gắn liền với ngân hàng/đối tác chưa
            thuận điểm, bạn vẫn có thể cân bằng qua 4 gợi ý thực tế (ốp lưng, hình nền, vị trí đặt
            máy, mật khẩu khóa máy / eSIM phụ) mà không cần vội đổi số.
          </p>
        </div>
      </div>
    </BentoModal>
  );
}

export default SimGuideModal;
