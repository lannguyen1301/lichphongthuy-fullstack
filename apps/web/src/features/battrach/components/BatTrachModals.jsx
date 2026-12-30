"use client";

import { BentoModal } from "@/components/bento/index.js";
import { MOUNTAINS_24 } from "../utils/battrach-engine.js";

export function BatTrachSectorModal({ sector, kua, onClose, onSelectDeg }) {
  if (!sector || !kua) return null;

  const mountains = MOUNTAINS_24.filter((m) => m.dir === sector.code).map((m) => m.name);

  return (
    <BentoModal
      open={Boolean(sector)}
      onClose={onClose}
      category={`Cung ${kua.name} (${kua.groupLabel}) • Quẻ ${sector.trigram} (${sector.trigramHanzi})`}
      title={`Hướng ${sector.dirName} — ${sector.starName} (${sector.star})`}
      metaPills={[
        {
          label: sector.isGood ? "Hướng Cát" : "Hướng Hung",
          highlight: sector.isGood,
        },
        { label: `Góc ${sector.range}` },
        { label: `3 Sơn: ${mountains.join(" – ")}` },
      ]}
      primaryAction={{
        label: `Xoay la bàn về ${sector.dirName} (${sector.centerDeg}°)`,
        onClick: () => {
          onSelectDeg?.(sector.centerDeg);
          onClose?.();
        },
      }}
    >
      <div className="bt-modal-content">
        <div className="bt-modal-box">
          <strong>Ý nghĩa Du Niên: {sector.short}</strong>
          <p>{sector.desc}</p>
        </div>

        <div className="bt-modal-box">
          <strong>
            {sector.isGood ? "Gợi ý kích hoạt thực tế" : "Phương án hóa giải & trung hòa thực dụng"}
          </strong>
          <p>{sector.remedy}</p>
        </div>

        <div className="bt-modal-box">
          <strong>Phối hợp không gian kiến trúc</strong>
          <p>
            {sector.isGood
              ? `Phương vị ${sector.dirName} (${sector.starName}) thuộc Tứ Cát của mệnh ${kua.name}. Phù hợp ưu tiên mở Cửa chính, bố trí phòng khách, phòng ngủ, bàn thờ hoặc bàn làm việc quay về hướng này.`
              : `Phương vị ${sector.dirName} (${sector.starName}) thuộc Tứ Hung của mệnh ${kua.name}. Theo nguyên tắc Tọa Hung Hướng Cát của Bát Trạch Minh Cảnh, có thể dùng làm khu vệ sinh, kho chứa hoặc tọa đặt Bếp nấu rồi xoay miệng bếp nhìn về hướng Cát.`}
          </p>
        </div>
      </div>
    </BentoModal>
  );
}

export function BatTrachGuideModal({ open, onClose }) {
  return (
    <BentoModal
      open={open}
      onClose={onClose}
      category="Học thuật Bát Trạch Minh Cảnh"
      title="Nguyên Lý Tính Cung Phi & Cách Đo Hướng Nhà Chuẩn"
      metaPills={[
        { label: "Đông / Tây Tứ Mệnh", highlight: true },
        { label: "24 Sơn Hướng" },
        { label: "Thực dụng • Không mê tín" },
      ]}
    >
      <div className="bt-modal-content">
        <div className="bt-modal-box">
          <strong>1. Quy đổi chuẩn năm Âm lịch (Sinh trước Tết Nguyên Đán)</strong>
          <p>
            Cung Phi Bát Trạch tính theo năm sinh Âm lịch và giới tính (Nam số 5 quy về Khôn, Nữ số 5
            quy về Cấn). Nếu sinh vào tháng 1 hoặc đầu tháng 2 Dương lịch trước mùng 1 Tết, hệ thống tự
            động quy về năm Âm lịch liền trước.
          </p>
        </div>

        <div className="bt-modal-box">
          <strong>2. Cách đo độ số mặt tiền nhà chuẩn</strong>
          <ul className="bt-modal-list">
            <li>
              <strong>Đứng bên trong nhà</strong> gần cửa chính, nhìn thẳng vuông góc ra ngoài mặt
              tiền (không đứng ngoài nhìn vào).
            </li>
            <li>
              Tránh cầm điện thoại sát cửa sắt, cột thép hoặc thiết bị từ tính mạnh để giảm sai số la
              bàn từ trường.
            </li>
            <li>
              Đo 2–3 lần ở các vị trí khác nhau trên trục cửa chính rồi lấy trị trung bình từ 0° đến
              359°.
            </li>
          </ul>
        </div>

        <div className="bt-modal-box">
          <strong>3. Nguyên tắc ứng dụng thực tế & hóa giải</strong>
          <p>
            Bát Trạch xét sự tương hợp <em>tĩnh</em> giữa Cung Phi gia chủ và 8 phương vị. Nếu nhà
            chưa hợp hướng Cửa chính, không cần đập phá hay lo lắng mê tín — hãy áp dụng nguyên tắc
            <strong> Tọa Hung Hướng Cát</strong> cho bếp nấu, tối ưu ánh sáng, thông gió tự nhiên
            và đối chiếu thêm Trạch Bàn <strong>Huyền Không Phi Tinh Vận 9</strong> theo đúng độ số
            24 Sơn.
          </p>
        </div>
      </div>
    </BentoModal>
  );
}
