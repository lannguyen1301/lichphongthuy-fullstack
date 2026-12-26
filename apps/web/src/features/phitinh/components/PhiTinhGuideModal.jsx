import { BentoModal } from "@/components/bento/index.js";

export function PhiTinhGuideModal({ open = false, onClose }) {
  return (
    <BentoModal
      open={open}
      onClose={onClose}
      category="Thẩm Thị Huyền Không Học"
      title="Hướng dẫn đọc Tinh Bàn Huyền Không Phi Tinh"
      maxWidth="68rem"
    >
      <div className="pt-guide-content">
        <div className="pt-guide-block">
          <h4>1. Hai chế độ Thời Không (Động) &amp; Trạch Bàn Nhà Ở (Tĩnh)</h4>
          <p>
            <strong>Thời Không Phi Tinh (4 Lớp):</strong> Theo dõi sự luân chuyển của 9 ngôi sao qua
            4 tầng Năm (đổi tại Lập Xuân 315°), Tháng (12 Tiết lệnh), Ngày (Dương Độn sau Đông Chí /
            Âm Độn sau Hạ Chí) và Giờ — dùng để chọn góc làm việc, mở cửa đón khí hàng ngày.
          </p>
          <p style={{ marginTop: "0.6rem" }}>
            <strong>Tinh Bàn Nhà Ở (24 Sơn Vận 1–9):</strong> Dựa trên độ hướng mặt tiền (0°–360°)
            và năm xây dựng/nhập trạch để lập Vận Bàn, Sơn Tinh, Hướng Tinh theo đúng phép{" "}
            <strong>Hạ Quái</strong> (chính hướng) và <strong>Thế Quái</strong> (kiêm hướng lệch
            trên 3°).
          </p>
        </div>

        <div className="pt-guide-block">
          <h4>2. Trọng tâm Hạ Nguyên Vận 9 (2024 – 2043)</h4>
          <ul>
            <li>
              <strong>Cửu Tử (Số 9 — Hỏa):</strong> Đương Vận Vương Tinh đại cát về tài lộc, danh
              vọng và hỷ sự.
            </li>
            <li>
              <strong>Nhất Bạch (Số 1 — Thủy) &amp; Bát Bạch (Số 8 — Thổ):</strong> Tiến Khí &amp;
              Bình ổn, lợi quý nhân, trí tuệ và tích sản bền vững.
            </li>
            <li>
              <strong>Ngũ Hoàng (Số 5 — Thổ) &amp; Nhị Hắc (Số 2 — Thổ):</strong> Phương vị cần giữ
              yên tĩnh, sạch thoáng, tránh khoan đục động thổ và ưu tiên gam trắng/kim loại tiết
              giảm Thổ khí.
            </li>
          </ul>
        </div>

        <div className="pt-guide-block">
          <h4>3. Huy hiệu Đại Cát Kép (Phi Tinh + Cung Phi Bát Trạch)</h4>
          <p>
            Khi bạn chọn Hồ sơ Bản mệnh hoặc Người thân, hệ thống tự tính{" "}
            <strong>Cung Phi Bát Trạch</strong> và đánh dấu các ô vừa thuộc 4 hướng tốt của mệnh chủ
            (Sinh Khí, Thiên Y, Diên Niên, Phục Vị), vừa đón sao Đương Vận 9/1/8 chiếu tới.
          </p>
        </div>
      </div>
    </BentoModal>
  );
}

export default PhiTinhGuideModal;
