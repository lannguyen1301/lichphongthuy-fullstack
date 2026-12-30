import { BentoModal } from "@/components/bento/index.js";

export function KyMonGuideModal({ open = false, onClose }) {
  return (
    <BentoModal
      open={open}
      onClose={onClose}
      category="Cẩm nang học thuật • Thời Gia Chuyển Bàn"
      title="Quy ước lập bàn & cách đọc nhanh Kỳ Môn Độn Giáp"
      maxWidth="68rem"
    >
      <div className="km-modal-stack">
        <div className="km-guide-block">
          <h3>1. Chuẩn Sách Bổ Pháp &amp; Ký Khôn Nhị Cung</h3>
          <p>
            Cục số được định chính xác theo <strong>kinh độ Mặt Trời thực tế (GMT+7)</strong> của 24
            Tiết Khí và <strong>Phù Đầu</strong> (Thượng / Trung / Hạ Nguyên). Trung Cung 5 luôn{" "}
            <strong>ký gửi sang Khôn 2</strong> (Thiên Cầm đồng hành cùng Thiên Nhuế; khi Tuần Thủ
            rơi cung 5 thì Trực Sử là Tử Môn). Giờ Tý muộn (23:00–23:59) tự chuyển Can Chi Ngày sang
            ngày kế tiếp.
          </p>
        </div>

        <div className="km-guide-block">
          <h3>2. Quy ước phương vị trên lưới 3×3</h3>
          <p>
            Theo bản đồ cổ học phương Đông, <strong>phía trên là Chính Nam (Ly 9)</strong>,{" "}
            <strong>phía dưới là Chính Bắc (Khảm 1)</strong>, bên trái là Chính Đông (Chấn 3) và bên
            phải là Chính Tây (Đoài 7).
          </p>
        </div>

        <div className="km-guide-block">
          <h3>3. 5 cờ trạng thái cần chú ý nhất</h3>
          <ul>
            <li>
              <strong>Không Vong:</strong> Năng lượng cung bị hụt hoặc chậm ứng, việc lớn cần chờ
              xung thực.
            </li>
            <li>
              <strong>Dịch Mã:</strong> Chủ di chuyển, thay đổi nhanh, tin tức đến sớm.
            </li>
            <li>
              <strong>Môn Bức:</strong> Ngũ hành Cửa khắc Cung — cát môn giảm lực, hung môn tăng
              sát.
            </li>
            <li>
              <strong>Kích Hình:</strong> Thiên Can Lục Nghi phạm hình tại cung — dễ trở ngại, áp
              lực.
            </li>
            <li>
              <strong>Nhập Mộ:</strong> Can rơi vào cung Mộ Khố — lực bị bó hẹp, khó phát huy hết.
            </li>
          </ul>
        </div>
      </div>
    </BentoModal>
  );
}

export default KyMonGuideModal;
