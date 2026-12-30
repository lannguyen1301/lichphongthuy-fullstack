"use client";

import { BentoModal } from "@/components/bento/index.js";

export function XemTuoiBabyModal({ item, onClose }) {
  if (!item) return null;

  return (
    <BentoModal
      open={Boolean(item)}
      onClose={onClose}
      category={`Điểm hợp cả Cha & Mẹ: ${item.score}/100 • ${item.gradeLabel}`}
      title={`Sinh con năm ${item.baby.year} (${item.baby.canChi} — ${item.baby.napAm})`}
      visual={{
        iconSrc: `/assets/icons/zodiac/${item.baby.zodiacFile}.svg`,
        label: `${item.baby.year} • ${item.baby.canChi}`,
        isZodiacFiltered: true,
      }}
      metaPills={[
        { label: `Mệnh ${item.baby.napAm}`, highlight: true },
        { label: `Hành ${item.baby.elementVn}` },
        { label: `${item.score}/100 điểm`, highlight: item.grade === "great" },
      ]}
    >
      <div className="xt-modal-cards">
        {item.bridgeNote ? (
          <div className="xt-crit-card xt-crit-card--good">
            <div className="xt-crit-card__label">Điểm cộng Thông Quan Hóa Giải (+8đ)</div>
            <p>{item.bridgeNote}</p>
          </div>
        ) : null}

        {item.details.map((d, idx) => (
          <div key={idx} className={`xt-crit-card xt-crit-card--${d.tone}`}>
            <div className="xt-crit-card__top">
              <strong>{d.title}</strong>
              <span>
                {d.score}/{d.max}đ
              </span>
            </div>
            <div className="xt-crit-card__label">{d.label}</div>
            <p>{d.desc}</p>
          </div>
        ))}
      </div>
    </BentoModal>
  );
}

export function XemTuoiGuideModal({ open, onClose }) {
  return (
    <BentoModal
      open={open}
      onClose={onClose}
      category="Học thuật & Phương pháp"
      title="Nguyên tắc chấm điểm Hợp Tuổi – Hóa Giải"
      metaPills={[
        { label: "5 Tiêu chí Hôn nhân", highlight: true },
        { label: "4 Tiêu chí Làm ăn" },
        { label: "Thông Quan Sinh Con" },
      ]}
    >
      <div className="xt-modal-cards">
        <div className="xt-crit-card xt-crit-card--good">
          <div className="xt-crit-card__top">
            <strong>1. Quy đổi chính xác năm Âm lịch (Sinh trước Tết)</strong>
            <span>GMT+7</span>
          </div>
          <p>
            Nếu nhập đầy đủ ngày Dương lịch (VD: 13/01/1987), hệ thống tự tra qua Lịch Vạn Niên để
            lấy đúng năm Âm lịch trước Tết Nguyên Đán (1986 — Bính Dần), tránh lệch Nạp Âm và Cung
            Phi.
          </p>
        </div>

        <div className="xt-crit-card">
          <div className="xt-crit-card__top">
            <strong>2. Thang điểm 100 minh bạch</strong>
            <span>5 tầng đối chiếu</span>
          </div>
          <p>
            Hôn nhân đánh giá 5 tiêu chí: Ngũ Hành Nạp Âm (25đ), Thiên Can (15đ), Địa Chi (20đ),
            Cung Phi Bát Trạch (25đ) và Thiên Mệnh Năm Sinh (15đ). Hợp tác Làm ăn tập trung 4 tiêu
            chí trọng tâm kinh doanh: Nạp Âm (30đ), Thiên Can (20đ), Địa Chi (25đ) và Cung Phi
            (25đ).
          </p>
        </div>

        <div className="xt-crit-card xt-crit-card--good">
          <div className="xt-crit-card__top">
            <strong>3. Thông Quan Hóa Giải khi Chọn Năm Sinh Con</strong>
            <span>+8đ</span>
          </div>
          <p>
            Nếu bản mệnh Cha và Mẹ tương khắc (ví dụ Thủy khắc Hỏa), năm sinh con mang hành trung
            gian (Mộc: Thủy sinh Mộc, Mộc sinh Hỏa) sẽ được cộng điểm Thông Quan Hóa Giải, giúp cân
            bằng hòa khí gia đạo.
          </p>
        </div>

        <div className="xt-crit-card">
          <div className="xt-crit-card__top">
            <strong>4. Góc nhìn trung lập, thực dụng</strong>
            <span>Tham khảo</span>
          </div>
          <p>
            Điểm hợp tuổi là tham chiếu về nhịp điệu tương sinh – tương khắc; sự thấu hiểu, minh
            bạch tài chính, bố trí không gian sống và chọn thời điểm khởi sự mới là yếu tố quyết
            định bền vững.
          </p>
        </div>
      </div>
    </BentoModal>
  );
}
