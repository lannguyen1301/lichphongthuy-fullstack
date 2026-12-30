"use client";

import { BentoModal } from "@/components/bento/index.js";

/**
 * DungSuDetailModal — Modal phân tích 5 lớp Trạch Nhật của 1 ngày (dùng BentoModal chuẩn Gói 3A).
 * Liên kết trực tiếp sang `/lich-ngay/YYYY-MM-DD` (0 link chết `.html`).
 */
export function DungSuDetailModal({ row, hasHost = false, onClose }) {
  if (!row) return null;

  const metaPills = [
    {
      label: row.isHoangDao ? "Ngày Hoàng Đạo" : "Ngày Hắc Đạo",
      highlight: row.isHoangDao,
    },
    { label: `Trực ${row.trucName}` },
    { label: `${row.dayCanChi} (${row.dayNapAm})` },
  ];

  if (hasHost && row.hostMatchLabel) {
    metaPills.push({
      label: row.hostMatchLabel,
      highlight: !row.hostConflict && row.hostMatchLabel.includes("Hợp"),
    });
  }

  const hoursList = row.goodHours?.length
    ? row.goodHours.map((h) => h.label).join(" • ")
    : "Không có khung giờ Hoàng Đạo hợp tuổi — cân nhắc đổi sang ngày khác.";

  return (
    <BentoModal
      open={Boolean(row)}
      onClose={onClose}
      category={`${row.purpose.name} • Điểm Trạch Nhật: ${row.score}/100 (${row.gradeLabel})`}
      title={`${row.weekday}, ${row.solarStr} (${row.lunarStr})`}
      metaPills={metaPills}
      primaryAction={{
        label: "Mở Lịch Ngày đầy đủ",
        to: `/lich-ngay/${row.isoDate}`,
      }}
      closeLabel="Đóng"
    >
      <div className="ds-modal-content">
        <div className="ds-reason-item">
          <strong>
            Thông tin Can Chi &amp; Giờ Hoàng Đạo{hasHost ? " (đã lọc xung tuổi)" : ""}
          </strong>
          <p>
            Ngày <strong>{row.dayCanChi}</strong> • Nạp Âm <strong>{row.dayNapAm}</strong> (Hành{" "}
            {row.dayElementVn}) • Trực <strong>{row.trucName}</strong>
            {row.solarTerm ? (
              <>
                {" "}
                • Tiết <strong>{row.solarTerm}</strong>
              </>
            ) : null}
            .
          </p>
          <p>
            <strong>Khung giờ đẹp gợi ý:</strong> {hoursList}
          </p>
        </div>

        {row.reasons.map((item, idx) => (
          <div
            key={`${item.title}-${idx}`}
            className={`ds-reason-item ds-reason-item--${item.type}`}
          >
            <strong>{item.title}</strong>
            <p>{item.desc}</p>
          </div>
        ))}
      </div>
    </BentoModal>
  );
}

export default DungSuDetailModal;
